// Reference-only, reversible calibration. The original source mask, its bounds,
// and its complete-raster diagnostics stay intact. Offsets are percentages of
// the detected bounding height (crown/sole) and width (horizontal midpoint).
export function validateAlignmentGuides(value){
 if(value==null)return null;
 if(typeof value!=='object'||Array.isArray(value)||![value.crown,value.sole,value.centre].every(Number.isInteger)||value.crown<0||value.crown>20||value.sole<0||value.sole>20||Math.abs(value.centre)>25)throw Error('Invalid reference alignment guides.');
 return value.crown||value.sole||value.centre?{crown:value.crown,sole:value.sole,centre:value.centre}:null;
}
export function alignmentForMask(m,guides=m.guides??null){
 const g=validateAlignmentGuides(guides);
 if(!g)return {crownY:m.y0,soleY:m.y1+1,height:m.height,center:(m.x0+m.x1+1)/2};
 const crownY=m.y0+m.height*g.crown/100,soleY=m.y1+1-m.height*g.sole/100,height=soleY-crownY;
 return {crownY,soleY,height,center:(m.x0+m.x1+1)/2+(m.x1-m.x0+1)*g.centre/100};
}
