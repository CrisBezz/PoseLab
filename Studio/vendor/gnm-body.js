/* Copyright 2026 Google LLC. Apache-2.0. Modified by PoseLab: extracted solver and pose mappings, neutral FK update. */
/**
 * GNM Body Interactive 3D Explorer (Section 4)
 * Pure-JS exact forward pass for GNM Body (64 control joints,
 * bone-aligned rotations, 88-joint swing-twist deformation rig, K=5 sparse LBS accurate to <1.3e-6 m).
 * 100% self-contained, relative-path compatible for static hosting.
 */
(function (root) {
  'use strict';

  function decodeB64(b64, TypedArr) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TypedArr(bytes.buffer);
  }

  function srgbToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function unpackSparseBasis(obj) {
    const counts = obj.counts;
    const scales = obj.scales;
    const allIdx = decodeB64(obj.indices, Uint16Array);
    const allDel = decodeB64(obj.deltas, Int16Array);
    const comps = new Array(counts.length);
    let offset = 0;
    for (let k = 0; k < counts.length; k++) {
      const cnt = counts[k];
      const sc = scales[k];
      const idx = allIdx.subarray(offset, offset + cnt);
      const del = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt * 3; i++) {
        del[i] = allDel[offset * 3 + i] * sc;
      }
      comps[k] = { count: cnt, indices: idx, deltas: del };
      offset += cnt;
    }
    return comps;
  }

  function axisAngleToRotMat(rx, ry, rz, out, offset) {
    const theta2 = rx * rx + ry * ry + rz * rz;
    if (theta2 < 1e-16) {
      out[offset] = 1; out[offset + 1] = 0; out[offset + 2] = 0;
      out[offset + 3] = 0; out[offset + 4] = 1; out[offset + 5] = 0;
      out[offset + 6] = 0; out[offset + 7] = 0; out[offset + 8] = 1;
      return;
    }
    const theta = Math.sqrt(theta2);
    const inv = 1.0 / theta;
    const kx = rx * inv, ky = ry * inv, kz = rz * inv;
    const s = Math.sin(theta);
    const omc = 1.0 - Math.cos(theta);
    out[offset]     = 1.0 + omc * (kx * kx - 1.0);
    out[offset + 1] = -s * kz + omc * kx * ky;
    out[offset + 2] =  s * ky + omc * kx * kz;
    out[offset + 3] =  s * kz + omc * ky * kx;
    out[offset + 4] = 1.0 + omc * (ky * ky - 1.0);
    out[offset + 5] = -s * kx + omc * ky * kz;
    out[offset + 6] = -s * ky + omc * kz * kx;
    out[offset + 7] =  s * kx + omc * kz * ky;
    out[offset + 8] = 1.0 + omc * (kz * kz - 1.0);
  }

  function mat3Mul(A, ao, B, bo, out, oo) {
    const a00 = A[ao],     a01 = A[ao + 1], a02 = A[ao + 2];
    const a10 = A[ao + 3], a11 = A[ao + 4], a12 = A[ao + 5];
    const a20 = A[ao + 6], a21 = A[ao + 7], a22 = A[ao + 8];
    const b00 = B[bo],     b01 = B[bo + 1], b02 = B[bo + 2];
    const b10 = B[bo + 3], b11 = B[bo + 4], b12 = B[bo + 5];
    const b20 = B[bo + 6], b21 = B[bo + 7], b22 = B[bo + 8];
    out[oo]     = a00 * b00 + a01 * b10 + a02 * b20;
    out[oo + 1] = a00 * b01 + a01 * b11 + a02 * b21;
    out[oo + 2] = a00 * b02 + a01 * b12 + a02 * b22;
    out[oo + 3] = a10 * b00 + a11 * b10 + a12 * b20;
    out[oo + 4] = a10 * b01 + a11 * b11 + a12 * b21;
    out[oo + 5] = a10 * b02 + a11 * b12 + a12 * b22;
    out[oo + 6] = a20 * b00 + a21 * b10 + a22 * b20;
    out[oo + 7] = a20 * b01 + a21 * b11 + a22 * b21;
    out[oo + 8] = a20 * b02 + a21 * b12 + a22 * b22;
  }

  // Swing-twist axial rotation decomposition
  function twistAngle(rx, ry, rz, ax, ay, az) {
    const h2 = 0.25 * (rx * rx + ry * ry + rz * rz);
    let real, imagScale;
    if (h2 <= 1e-5) {
      real = 1.0 - h2 * (0.5 - h2 / 24.0);
      imagScale = 0.5 * (1.0 - h2 * (1.0 / 6.0 - h2 / 120.0));
    } else {
      const h = Math.sqrt(h2);
      real = Math.cos(h);
      imagScale = 0.5 * Math.sin(h) / h;
    }
    let along = imagScale * (rx * ax + ry * ay + rz * az);
    if (real < 0.0) along = -along;
    return 2.0 * Math.atan2(along, Math.abs(real));
  }

  class GNMBodySolver {
    constructor(raw) {
      this.raw = raw;
      this.numVertices = raw.numVertices;
      this.numControlJoints = raw.numControlJoints;
      this.numDeformationJoints = raw.numDeformationJoints;
      this.numIdentity = raw.numIdentityInteractive;
      this.numExpression = raw.numExpressionInteractive;

      this.templateVertices = decodeB64(raw.templateVertices, Float32Array);
      this.templateJoints = decodeB64(raw.templateJointPositions, Float32Array);
      this.jointParents = Int32Array.from(raw.jointParentIndices);
      this.jointNames = raw.jointNames;
      this.jointMap = {};
      for (let i = 0; i < this.jointNames.length; i++) this.jointMap[this.jointNames[i]] = i;

      this.boneOrientations = decodeB64(raw.boneAlignedOrientations, Float32Array);
      this.rigCtrlIdx = Int32Array.from(raw.rigControlJointIndices);
      this.rigTwistDrv = Int32Array.from(raw.rigTwistDriverIndices);
      this.rigTwistFrac = Float32Array.from(raw.rigTwistFractions);

      this.sparseJ = decodeB64(raw.sparseSkinJoints, Uint8Array);
      this.sparseW = decodeB64(raw.sparseSkinWeights, Float32Array);
      this.visibleTriangles = decodeB64(raw.visibleTriangles, Uint16Array);

      this.idSparse = unpackSparseBasis(raw.identityBasis);
      this.idJointBasis = decodeB64(raw.jointIdentityBasis, Float32Array);
      this.exSparse = unpackSparseBasis(raw.expressionBasis);
      // P4: append verified official GNM basis modes; the original 42/16
      // sparse modes, skinning and joint ordering remain byte-identical.
      if (raw.physique) {
        this.idSparse.push(...unpackSparseBasis(raw.physique.identityBasis));
        this.exSparse.push(...unpackSparseBasis(raw.physique.expressionBasis));
        const jointTail = decodeB64(raw.physique.jointIdentityBasis, Float32Array);
        const extended = new Float32Array(this.idJointBasis.length + jointTail.length);
        extended.set(this.idJointBasis); extended.set(jointTail, this.idJointBasis.length);
        this.idJointBasis = extended;
      }
      if (this.idSparse.length !== this.numIdentity || this.exSparse.length !== this.numExpression ||
          this.idJointBasis.length !== this.numIdentity * this.numControlJoints * 3) throw Error('GNM basis length mismatch.');

      // Scratch buffers
      this.vBind = new Float32Array(this.numVertices * 3);
      this.vOut = new Float32Array(this.numVertices * 3);
      this.vNorm = new Float32Array(this.numVertices * 3);
      this.jBind = new Float64Array(this.numControlJoints * 3);
      this.rotWorld = new Float64Array(this.numControlJoints * 3);
      this.localR = new Float64Array(this.numControlJoints * 9);
      this.worldR = new Float64Array(this.numControlJoints * 9);
      this.worldT = new Float64Array(this.numControlJoints * 3);
      this.rigR = new Float64Array(this.numDeformationJoints * 9);
      this.rigT = new Float64Array(this.numDeformationJoints * 3);
      this.skinT = new Float64Array(this.numDeformationJoints * 3);
      this.tmpTwistR = new Float64Array(9);
      this.tmpOutR = new Float64Array(9);
      // PoseLab Own fitting, null for all canonical and legacy characters.
      this.fitOffsets = null;
      this.fitBase = new Float64Array(this.numControlJoints * 3);
      this.fitChild = new Int32Array(this.numControlJoints);
    }

    evaluate(identity, expression, rotationsBone, translation, jointsOnly = false) {
      const V = this.numVertices;
      const J = this.numControlJoints;
      const D = this.numDeformationJoints;

      if (!jointsOnly) this.vBind.set(this.templateVertices);
      for (let i = 0; i < J * 3; i++) this.jBind[i] = this.templateJoints[i];

      if (identity) {
        const jStride = J * 3;
        for (let k = 0; k < this.numIdentity; k++) {
          const c = identity[k];
          if (c === 0) continue;
          const comp = this.idSparse[k];
          const idx = comp.indices;
          const del = comp.deltas;
          const cnt = comp.count;
          if (!jointsOnly) for (let i = 0; i < cnt; i++) {
            const v3 = idx[i] * 3;
            const d3 = i * 3;
            this.vBind[v3]     += c * del[d3];
            this.vBind[v3 + 1] += c * del[d3 + 1];
            this.vBind[v3 + 2] += c * del[d3 + 2];
          }
          const jbOff = k * jStride;
          for (let i = 0; i < jStride; i++) {
            this.jBind[i] += c * this.idJointBasis[jbOff + i];
          }
        }
      }

      // Artist-local bind-space fields, authored from the same canonical
      // mesh. Apply once before the existing expression and skinning paths.
      if (!jointsOnly && identity?.localShape) {
        if (!this.localShapeFields) throw Error('Local sculpt fields unavailable');
        const same=this.localGuardIdentity?.length===identity.length&&identity.every((v,i)=>v===this.localGuardIdentity[i])&&identity.localShape.every((v,i)=>v===this.localGuardShape[i]);
        const baseline=same?null:this.vBind.slice();
        for (let k=0;k<identity.localShape.length;k++) {
          const c=identity.localShape[k];if(!c)continue;
          const {indices,deltas}=this.localShapeFields[k];
          for(let i=0;i<indices.length;i++){const v=indices[i]*3,d=i*3;for(let a=0;a<3;a++)this.vBind[v+a]+=c*deltas[d+a]}
        }
        if(!same){this.localGuardIdentity=Float32Array.from(identity);this.localGuardShape=Float32Array.from(identity.localShape);this.localGuardSafe=this.checkLocalShape(baseline,this.vBind)}
        this.localShapeSafe=this.localGuardSafe;
      } else if (!jointsOnly) this.localShapeSafe=true;

      if (expression && !jointsOnly) {
        for (let k = 0; k < this.numExpression; k++) {
          const c = expression[k];
          if (c === 0) continue;
          const comp = this.exSparse[k];
          const idx = comp.indices;
          const del = comp.deltas;
          const cnt = comp.count;
          for (let i = 0; i < cnt; i++) {
            const v3 = idx[i] * 3;
            const d3 = i * 3;
            this.vBind[v3]     += c * del[d3];
            this.vBind[v3 + 1] += c * del[d3 + 1];
            this.vBind[v3 + 2] += c * del[d3 + 2];
          }
        }
      }

      // Move actual rest joints, and extend/shift the transfer guide using
      // its original sparse skin weights and interpolation along each bone.
      // Imported mesh positions are never changed by this pre-bind fitting.
      if (this.fitOffsets) {
        const o=this.fitOffsets,base=this.fitBase;
        base.set(this.jBind);
        if (!jointsOnly) {
          this.fitChild.fill(-1);
          // Longest anatomical child is the principal segment at branches.
          const lens=new Float64Array(J);
          for(let j=1;j<J;j++){
            const p=this.jointParents[j],a=p*3,b=j*3;
            const l=(base[b]-base[a])**2+(base[b+1]-base[a+1])**2+(base[b+2]-base[a+2])**2;
            if(l>lens[p]){lens[p]=l;this.fitChild[p]=j;}
          }
          for(let v=0;v<V;v++){
            const i=v*3,x=this.vBind[i],y=this.vBind[i+1],z=this.vBind[i+2];
            let dx=0,dy=0,dz=0;
            for(let k=0;k<5;k++){
              const w=this.sparseW[v*5+k];if(!w)break;
              const j=this.rigCtrlIdx[this.sparseJ[v*5+k]],a=j*3,c=this.fitChild[j];let t=0,b=a;
              if(c>=0&&lens[j]>1e-14){
                b=c*3;t=Math.max(0,Math.min(1,((x-base[a])*(base[b]-base[a])+(y-base[a+1])*(base[b+1]-base[a+1])+(z-base[a+2])*(base[b+2]-base[a+2]))/lens[j]));
              }
              dx+=w*(o[a]+(o[b]-o[a])*t);dy+=w*(o[a+1]+(o[b+1]-o[a+1])*t);dz+=w*(o[a+2]+(o[b+2]-o[a+2])*t);
            }
            this.vBind[i]+=dx;this.vBind[i+1]+=dy;this.vBind[i+2]+=dz;
          }
        }
        for(let i=0;i<J*3;i++)this.jBind[i]+=o[i];
      }

      let hasPose = false;
      if (rotationsBone) {
        for (let i = 0; i < J * 3; i++) {
          if (rotationsBone[i] !== 0) { hasPose = true; break; }
        }
      }
      if (!hasPose && translation) {
        if (translation[0] !== 0 || translation[1] !== 0 || translation[2] !== 0) hasPose = true;
      }
      // PoseLab: always update FK, including neutral pose.

      // Convert bone-aligned rotations to world-aligned: r_world = B @ r_bone
      const B = this.boneOrientations;
      if (rotationsBone) {
        for (let j = 0; j < J; j++) {
          const r3 = j * 3;
          const b9 = j * 9;
          const bx = rotationsBone[r3], by = rotationsBone[r3 + 1], bz = rotationsBone[r3 + 2];
          const wx = B[b9]     * bx + B[b9 + 1] * by + B[b9 + 2] * bz;
          const wy = B[b9 + 3] * bx + B[b9 + 4] * by + B[b9 + 5] * bz;
          const wz = B[b9 + 6] * bx + B[b9 + 7] * by + B[b9 + 8] * bz;
          this.rotWorld[r3] = wx;
          this.rotWorld[r3 + 1] = wy;
          this.rotWorld[r3 + 2] = wz;
          axisAngleToRotMat(wx, wy, wz, this.localR, b9);
        }
      } else {
        this.rotWorld.fill(0);
        for (let j = 0; j < J; j++) axisAngleToRotMat(0, 0, 0, this.localR, j * 9);
      }

      // Forward kinematics over 64 control joints
      for (let k = 0; k < 9; k++) this.worldR[k] = this.localR[k];
      const tx = translation ? translation[0] : 0;
      const ty = translation ? translation[1] : 0;
      const tz = translation ? translation[2] : 0;
      this.worldT[0] = this.jBind[0] + tx;
      this.worldT[1] = this.jBind[1] + ty;
      this.worldT[2] = this.jBind[2] + tz;

      for (let j = 1; j < J; j++) {
        const p = this.jointParents[j];
        const j9 = j * 9, p9 = p * 9;
        const j3 = j * 3, p3 = p * 3;
        mat3Mul(this.worldR, p9, this.localR, j9, this.worldR, j9);
        const dx = this.jBind[j3] - this.jBind[p3];
        const dy = this.jBind[j3 + 1] - this.jBind[p3 + 1];
        const dz = this.jBind[j3 + 2] - this.jBind[p3 + 2];
        this.worldT[j3]     = this.worldT[p3]     + this.worldR[p9]     * dx + this.worldR[p9 + 1] * dy + this.worldR[p9 + 2] * dz;
        this.worldT[j3 + 1] = this.worldT[p3 + 1] + this.worldR[p9 + 3] * dx + this.worldR[p9 + 4] * dy + this.worldR[p9 + 5] * dz;
        this.worldT[j3 + 2] = this.worldT[p3 + 2] + this.worldR[p9 + 6] * dx + this.worldR[p9 + 7] * dy + this.worldR[p9 + 8] * dz;
      }

      // PoseLab: capture can evaluate only the identical FK prefix, leaving
      // vertex/skin buffers untouched until a candidate is rendered.
      if (jointsOnly) return this.worldT;
      // P5: the bind transform arrays also need to be current in neutral.
      // Keep the exact previous neutral vertex output below.
      // Build 88 deformation joint transforms (with swing-twist!)
      for (let d = 0; d < D; d++) {
        const c = this.rigCtrlIdx[d];
        const c9 = c * 9, c3 = c * 3;
        const d9 = d * 9, d3 = d * 3;
        const drv = this.rigTwistDrv[d];
        if (drv !== -1) {
          const ax = B[c9 + 2], ay = B[c9 + 5], az = B[c9 + 8];
          const dr3 = drv * 3;
          const twAng = twistAngle(
            this.rotWorld[dr3], this.rotWorld[dr3 + 1], this.rotWorld[dr3 + 2],
            ax, ay, az
          );
          const scale = this.rigTwistFrac[d] - (drv === c ? 1.0 : 0.0);
          const ang = scale * twAng;
          axisAngleToRotMat(ax * ang, ay * ang, az * ang, this.tmpTwistR, 0);
          mat3Mul(this.worldR, c9, this.tmpTwistR, 0, this.rigR, d9);
        } else {
          for (let k = 0; k < 9; k++) this.rigR[d9 + k] = this.worldR[c9 + k];
        }
        const jx = this.jBind[c3], jy = this.jBind[c3 + 1], jz = this.jBind[c3 + 2];
        this.skinT[d3]     = this.worldT[c3]     - (this.rigR[d9]     * jx + this.rigR[d9 + 1] * jy + this.rigR[d9 + 2] * jz);
        this.skinT[d3 + 1] = this.worldT[c3 + 1] - (this.rigR[d9 + 3] * jx + this.rigR[d9 + 4] * jy + this.rigR[d9 + 5] * jz);
        this.skinT[d3 + 2] = this.worldT[c3 + 2] - (this.rigR[d9 + 6] * jx + this.rigR[d9 + 7] * jy + this.rigR[d9 + 8] * jz);
      }

      if (!hasPose) { this.vOut.set(this.vBind); return this.vOut; }
      // Exact K=5 sparse LBS over 88 deformation joints
      const sj = this.sparseJ;
      const sw = this.sparseW;
      const rigR = this.rigR;
      const skinT = this.skinT;
      const vb = this.vBind;
      const vo = this.vOut;
      for (let v = 0; v < V; v++) {
        const v3 = v * 3;
        const v5 = v * 5;
        const vx = vb[v3], vy = vb[v3 + 1], vz = vb[v3 + 2];
        let ox = 0, oy = 0, oz = 0;
        for (let k = 0; k < 5; k++) {
          const w = sw[v5 + k];
          if (w === 0) break;
          const d = sj[v5 + k];
          const d9 = d * 9, d3 = d * 3;
          ox += w * (rigR[d9]     * vx + rigR[d9 + 1] * vy + rigR[d9 + 2] * vz + skinT[d3]);
          oy += w * (rigR[d9 + 3] * vx + rigR[d9 + 4] * vy + rigR[d9 + 5] * vz + skinT[d3 + 1]);
          oz += w * (rigR[d9 + 6] * vx + rigR[d9 + 7] * vy + rigR[d9 + 8] * vz + skinT[d3 + 2]);
        }
        vo[v3] = ox;
        vo[v3 + 1] = oy;
        vo[v3 + 2] = oz;
      }
      return vo;
    }

    computeNormals() {
      const n = this.vNorm;
      const v = this.vOut;
      const tris = this.visibleTriangles;
      n.fill(0);
      for (let i = 0; i < tris.length; i += 3) {
        const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3;
        const ax = v[a], ay = v[a + 1], az = v[a + 2];
        const e1x = v[b] - ax, e1y = v[b + 1] - ay, e1z = v[b + 2] - az;
        const e2x = v[c] - ax, e2y = v[c + 1] - ay, e2z = v[c + 2] - az;
        const nx = e1y * e2z - e1z * e2y;
        const ny = e1z * e2x - e1x * e2z;
        const nz = e1x * e2y - e1y * e2x;
        n[a] += nx; n[a + 1] += ny; n[a + 2] += nz;
        n[b] += nx; n[b + 1] += ny; n[b + 2] += nz;
        n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
      }
      for (let i = 0; i < this.numVertices; i++) {
        const o = i * 3;
        const nx = n[o], ny = n[o + 1], nz = n[o + 2];
        const len = Math.hypot(nx, ny, nz);
        if (len > 1e-12) {
          const inv = 1.0 / len;
          n[o] = nx * inv; n[o + 1] = ny * inv; n[o + 2] = nz * inv;
        } else {
          n[o] = 0; n[o + 1] = 1; n[o + 2] = 0;
        }
      }
      return n;
    }
  }


  const POSE_GROUPS = [
    {
      title: 'Torso & Head',
      badge: 'Bone-aligned',
      items: [
        { key: 'spine_yaw', label: 'Torso Twist', joints: [['spine_1', 2, 0.35], ['spine_2', 2, 0.35], ['spine_3', 2, 0.30]], min: -45, max: 45 },
        { key: 'spine_pitch', label: 'Torso Bend', joints: [['spine_1', 1, 0.35], ['spine_2', 1, 0.35], ['spine_3', 1, 0.30]], min: -25, max: 35 },
        { key: 'head_yaw', label: 'Head Yaw', joints: [['neck', 2, 0.40], ['head', 2, 0.60]], min: -60, max: 60 },
        { key: 'head_pitch', label: 'Head Pitch', joints: [['neck', 1, 0.35], ['head', 1, 0.65]], min: -35, max: 35 },
        { key: 'head_roll', label: 'Head Tilt', joints: [['neck', 0, 0.35], ['head', 0, 0.65]], min: -30, max: 30 },
      ],
    },
    {
      title: 'Arms & Forearm Twist (88-Joint Rig)',
      badge: 'Swing-Twist',
      items: [
        { key: 'l_arm_lift', label: 'L Arm Raise', joints: [['left_shoulder', 0, -0.15], ['left_arm', 0, -0.85]], min: -45, max: 95 },
        { key: 'l_arm_fwd', label: 'L Arm Forward', joints: [['left_arm', 1, 1.0]], min: -35, max: 85 },
        { key: 'l_elbow', label: 'L Elbow Flex', joints: [['left_elbow', 1, 1.0]], min: 0, max: 130 },
        { key: 'l_forearm_tw', label: 'L Forearm Twist', joints: [['left_hand', 2, 1.0]], min: -85, max: 85 },
        { key: 'r_arm_lift', label: 'R Arm Raise', joints: [['right_shoulder', 0, -0.15], ['right_arm', 0, -0.85]], min: -45, max: 95 },
        { key: 'r_arm_fwd', label: 'R Arm Forward', joints: [['right_arm', 1, 1.0]], min: -35, max: 85 },
        { key: 'r_elbow', label: 'R Elbow Flex', joints: [['right_elbow', 1, 1.0]], min: 0, max: 130 },
        { key: 'r_forearm_tw', label: 'R Forearm Twist', joints: [['right_hand', 2, 1.0]], min: -85, max: 85 },
      ],
    },
    {
      title: 'Hands & Legs',
      badge: 'Fingers + Lower',
      items: [
        {
          key: 'l_grip', label: 'L Finger Curl',
          joints: ['index', 'middle', 'ring', 'pinky'].flatMap((f) => [1, 2, 3].map((s) => [`left_hand_${f}_${s}`, 1, 1.0])),
          min: -10, max: 75,
        },
        {
          key: 'r_grip', label: 'R Finger Curl',
          joints: ['index', 'middle', 'ring', 'pinky'].flatMap((f) => [1, 2, 3].map((s) => [`right_hand_${f}_${s}`, 1, 1.0])),
          min: -10, max: 75,
        },
        { key: 'l_hip', label: 'L Hip Flex', joints: [['left_leg', 1, -1.0]], min: -30, max: 75 },
        { key: 'l_knee', label: 'L Knee Flex', joints: [['left_knee', 1, 1.0]], min: 0, max: 115 },
        { key: 'r_hip', label: 'R Hip Flex', joints: [['right_leg', 1, -1.0]], min: -30, max: 75 },
        { key: 'r_knee', label: 'R Knee Flex', joints: [['right_knee', 1, 1.0]], min: 0, max: 115 },
      ],
    },
  ];

  const POSE_PRESETS = {
    apose: {},
    tpose: { l_arm_lift: 46, r_arm_lift: 46 },
    wave: { spine_yaw: 12, head_yaw: -14, l_arm_lift: 74, l_arm_fwd: 18, l_elbow: 88, l_forearm_tw: 35, r_arm_lift: -24, r_elbow: 24, r_grip: 28, l_hip: 8, l_knee: 10 },
    stride: { spine_yaw: -14, head_yaw: 10, l_arm_lift: -26, l_arm_fwd: 32, l_elbow: 45, r_arm_lift: -26, r_arm_fwd: -22, r_elbow: 28, l_hip: -18, l_knee: 24, r_hip: 28, r_knee: 34, l_grip: 24, r_grip: 24 },
  };


  root.GNMBodyDemo = { GNMBodySolver, POSE_GROUPS, POSE_PRESETS };
})(globalThis);

