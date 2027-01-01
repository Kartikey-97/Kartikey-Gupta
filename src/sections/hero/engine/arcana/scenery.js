// The tower is mirrored horizontally on the plate. Hand angles use card space.
export const belfry={x:535,y:276,scale:1.64,dialX:16,dialY:23};

export function localHands(date,reduced,out){
 const sec=reduced?0:date.getSeconds()+date.getMilliseconds()/1000;
 const min=date.getMinutes()+sec/60;
 const tau=2*Math.PI;
 out[0]=(date.getHours()%12+min/60)*tau/12;
 out[1]=min*tau/60;
}

// Turning the 600-unit plate reverses its horizontal coordinate.
export const solar={x:390,y:163,radius:71};
export const eclipse={...solar,x:600-solar.x};

export const openings=[
 {bounds:[119.52,753,9,39],scale:.89,motion:[13.8,.08,72,.46]},
 {bounds:[486.24,757,7.5,32],scale:.78,motion:[9.7,.62,49,.59]},
 {bounds:[36.44,652,4.5,31],motion:[10.5,.18,54,.52]},
 {bounds:[119.52,702,4.5,30],motion:[15.2,.78,76,.65]},
 {bounds:[560.68,610,5,34],motion:[12.3,.39,43,.38]},
 {bounds:[486.24,705,3.8,21],motion:[8.9,.93,68,.47]}
];
