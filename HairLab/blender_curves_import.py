"""Import HairLab BL2 curve JSON as native Blender Curves (4.3+).

Usage in Blender: import_curves(json.load(open(path)))
Returns a list of created Blender objects. No mesh reconstruction or remeshing.
Source Y-up metres converted to right-handed Blender Z-up metres.
"""
import math
import bpy
from array import array

MAX_POINTS = 400000

def import_curves(data, collection=None):
    if not isinstance(data, dict) or data.get("format") != "PoseLab HairLab Blender Curves" or data.get("version") != 1:
        raise ValueError("Unsupported HairLab Blender curve data")
    if (data.get("units"), data.get("up"), data.get("handedness"), data.get("pathStride")) != ("metres", "Y", "right", 5):
        raise ValueError("Invalid HairLab curve coordinate system")
    groups, curves, segments = data.get("groups"), data.get("curves"), data.get("segments")
    if not isinstance(groups, list) or not 1 <= len(groups) <= 8 or not all(isinstance(n, str) and 1 <= len(n) <= 64 for n in groups):
        raise ValueError("Invalid HairLab curve groups")
    if not isinstance(segments, int) or not 8 <= segments <= 32 or not isinstance(curves, list) or not 1 <= len(curves) <= 16384 or len(curves)*(segments+1) > MAX_POINTS:
        raise ValueError("Invalid HairLab curve size")
    roughness = data.get("groupRoughness") or [.73]*len(groups)
    if not isinstance(roughness,list) or len(roughness)!=len(groups) or any(not isinstance(v,(float,int)) or not math.isfinite(v) or not 0<=v<=1 for v in roughness):
        raise ValueError("Invalid HairLab group roughness")
    lengths, loc, radius, longitudinal, colours, group_ids = [], array('f'), array('f'), array('f'), array('f'), array('i')
    has_colours = any(isinstance(c, dict) and "rgba" in c for c in curves)
    for c in curves:
        if not isinstance(c, dict):
            raise ValueError("Invalid HairLab curve")
        path, gi, rgba = c.get("path"), c.get("group"), c.get("rgba")
        if not isinstance(gi, int) or not 0 <= gi < len(groups) or not isinstance(path, list) or len(path) != (segments+1)*5:
            raise ValueError("Invalid HairLab curve samples")
        if has_colours and (not isinstance(rgba, list) or len(rgba) != (segments+1)*4 or any(not isinstance(v, int) or not 0<=v<=255 for v in rgba)):
            raise ValueError("Invalid HairLab curve colours")
        lengths.append(segments+1)
        group_ids.append(gi)
        for i in range(0,len(path),5):
            x,y,z,r,u = path[i:i+5]
            if any(not isinstance(v,(int,float)) or not math.isfinite(v) for v in (x,y,z,r,u)) or max(abs(x),abs(y),abs(z)) > 10 or not 0<r<=.002 or not 0<=u<=1 or abs(u-(i//5)/segments)>1e-5:
                raise ValueError("Invalid HairLab point, radius or longitudinal coordinate")
            loc.extend((x,-z,y)); radius.append(r); longitudinal.append(u)
            if has_colours:
                j=(i//5)*4; colours.extend(v/255 for v in rgba[j:j+4])
    # Validate complete payload before creating objects.
    geom = bpy.data.hair_curves.new("HairLab fibres")
    obj = None
    try:
        geom.add_curves(lengths)
        geom.attributes["position"].data.foreach_set("vector",loc)
        rad = geom.attributes.get("radius") or geom.attributes.new("radius","FLOAT","POINT")
        rad.data.foreach_set("value",radius)
        geom.attributes.new("root_to_tip","FLOAT","POINT").data.foreach_set("value",longitudinal)
        geom.attributes.new("hair_region","INT","CURVE").data.foreach_set("value",group_ids)
        geom.attributes.new("hair_roughness","FLOAT","CURVE").data.foreach_set("value",array("f",(roughness[i] for i in group_ids)))
        if has_colours:
            geom.attributes.new("hair_colour","FLOAT_COLOR","POINT").data.foreach_set("color",colours)
        geom.update_tag()
        obj = bpy.data.objects.new("HairLab fibres",geom)
        (collection or bpy.context.collection).objects.link(obj)
        obj["hair_region_names"] = groups
        obj["source"] = "PoseLab HairLab Blender Curves v1"
        obj["source_units"] = "metres"
        material = bpy.data.materials.new("HairLab fibre colour"); material.use_nodes=True
        bsdf=material.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            attr=material.node_tree.nodes.new("ShaderNodeAttribute");attr.attribute_name="hair_roughness"
            material.node_tree.links.new(attr.outputs["Fac"],bsdf.inputs["Roughness"])
            if has_colours:
                attr=material.node_tree.nodes.new("ShaderNodeAttribute");attr.attribute_name="hair_colour"
                material.node_tree.links.new(attr.outputs["Color"],bsdf.inputs["Base Color"])
        geom.materials.append(material)
        return [obj]
    except Exception:
        if obj: bpy.data.objects.remove(obj,do_unlink=True)
        if geom.users==0: bpy.data.hair_curves.remove(geom)
        raise
