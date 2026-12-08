// Segment-circle entry, never a teleport segment. A standing core is not a new entry.
export function entryFraction(x,y,dx,dy,r){
 const c=x*x+y*y-r*r,a=dx*dx+dy*dy,b=x*dx+y*dy,d=b*b-a*c;
 // Boundary moving inward is an entry; standing, already inside, outward and tangent are not.
 if(c<0||!a||b>=0||d<=0)return null;
 const u=(-b-Math.sqrt(d))/a;
 return u>=0&&u<=1?u:null;
}
