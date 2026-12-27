// Generado. three-gpu-pathtracer 0.0.24 (MIT, G. Johnson), three-mesh-bvh 0.9.18 (MIT), mp4-muxer 5 (MIT, Vanilagy);
// incluye el filtro glslSmartDeNoise (BSD-2, Michele Morrone). No editar a mano.
var $a=Object.defineProperty;var ja=(t,e)=>{for(var i in e)$a(t,i,{get:e[i],enumerable:!0})};import{BufferGeometry as bc}from"./three.module.js";import{Box3 as rl}from"./three.module.js";var at=Math.pow(2,-24),Bt=Symbol("SKIP_GENERATION"),fi={strategy:0,maxDepth:40,targetLeafSize:10,useSharedArrayBuffer:!1,setBoundingBox:!0,onProgress:null,indirect:!1,verbose:!0,range:null,[Bt]:!1};function j(t,e,i){return i.min.x=e[t],i.min.y=e[t+1],i.min.z=e[t+2],i.max.x=e[t+3],i.max.y=e[t+4],i.max.z=e[t+5],i}function Nt(t){let e=-1,i=-1/0;for(let r=0;r<3;r++){let n=t[r+3]-t[r];n>i&&(i=n,e=r)}return e}function zr(t,e,i){for(let r=0;r<3;r++){let n=e[t+2*r],o=e[t+2*r+1],s=n-o,l=n+o;s<i[r]&&(i[r]=s),l>i[r+3]&&(i[r+3]=l)}}function hi(t){let e=t[3]-t[0],i=t[4]-t[1],r=t[5]-t[2];return 2*(e*i+i*r+r*e)}function k(t,e){return e[t+15]===65535}function H(t,e){return e[t+6]}function q(t,e){return e[t+14]}function W(t){return t+8}function V(t,e){let i=e[t+6];return t+i*8}function De(t,e){return e[t+7]}function mi(t,e,i,r,n){let o=1/0,s=1/0,l=1/0,c=-1/0,h=-1/0,f=-1/0,u=1/0,a=1/0,d=1/0,g=-1/0,x=-1/0,m=-1/0,T=t.offset||0;for(let p=(e-T)*6,v=(e+i-T)*6;p<v;p+=6){let y=t[p+0],w=t[p+1],I=y-w,S=y+w;I<o&&(o=I),S>c&&(c=S),y<u&&(u=y),y>g&&(g=y);let C=t[p+2],R=t[p+3],A=C-R,P=C+R;A<s&&(s=A),P>h&&(h=P),C<a&&(a=C),C>x&&(x=C);let _=t[p+4],M=t[p+5],D=_-M,N=_+M;D<l&&(l=D),N>f&&(f=N),_<d&&(d=_),_>m&&(m=_)}r[0]=o,r[1]=s,r[2]=l,r[3]=c,r[4]=h,r[5]=f,n[0]=u,n[1]=a,n[2]=d,n[3]=g,n[4]=x,n[5]=m}var be=8,Lr=8,kr=new Int32Array(be),ye=new Float32Array(be*6),lt=new Float32Array(be*6),de=new Float32Array(6),di=new Float32Array(6),Ee=new Int32Array(Lr),tn=new Float32Array(Lr*6);function Qa(t,e,i,r){for(let n=0;n<3;n++){let o=e[t+2*n],s=e[t+2*n+1],l=o-s,c=o+s;l<i[r+n]&&(i[r+n]=l),c>i[r+n+3]&&(i[r+n+3]=c)}}function rn(t,e){let i=t[e+3]-t[e],r=t[e+4]-t[e+1],n=t[e+5]-t[e+2];return 2*(i*r+r*n+n*i)}function nn(t,e,i,r,n,o){let s=-1,l=0;if(o===0)s=Nt(e),s!==-1&&(l=(e[s]+e[s+3])/2);else if(o===1)s=Nt(t),s!==-1&&(l=Ka(i,r,n,s));else if(o===2){let c=hi(t),h=1.25*n,f=i.offset||0,u=(r-f)*6,a=(r+n-f)*6;for(let d=0;d<3;d++){let g=e[d],T=(e[d+3]-g)/be;if(n<Lr){for(let p=0;p<n;p++){let v=u+p*6,y=i[v+2*d],w=p;for(;w>0&&i[Ee[w-1]+2*d]>y;)Ee[w]=Ee[w-1],w--;Ee[w]=v}for(let p=0;p<3;p++)de[p]=1/0,de[p+3]=-1/0,di[p]=1/0,di[p+3]=-1/0;for(let p=n-1;p>=0;p--)zr(Ee[p],i,di),tn.set(di,p*6);for(let p=0;p<n-1;p++){zr(Ee[p],i,de);let v=i[Ee[p+1]+2*d];if(i[Ee[p]+2*d]===v)continue;let y=p+1,w=n-y,I=hi(de)/c,S=rn(tn,y*6)/c,C=1+1.25*(I*y+S*w);C<h&&(s=d,h=C,l=v)}}else{for(let y=0;y<be;y++){kr[y]=0;for(let w=0;w<3;w++)ye[y*6+w]=1/0,ye[y*6+w+3]=-1/0}for(let y=u;y<a;y+=6){let S=~~((i[y+2*d]-g)/T);S>=be&&(S=be-1),kr[S]++,Qa(y,i,ye,S*6)}let p=(be-1)*6;for(let y=0;y<6;y++)lt[p+y]=ye[p+y];for(let y=be-2;y>=0;y--){let w=y*6,I=w+6;for(let S=0;S<3;S++)lt[w+S]=Math.min(ye[w+S],lt[I+S]),lt[w+S+3]=Math.max(ye[w+S+3],lt[I+S+3])}let v=0;for(let y=0;y<be-1;y++){let w=y*6,I=kr[y];if(I!==0)for(let P=0;P<3;P++)v===0?(de[P]=ye[w+P],de[P+3]=ye[w+P+3]):(de[P]=Math.min(de[P],ye[w+P]),de[P+3]=Math.max(de[P+3],ye[w+P+3]));v+=I;let S=0,C=0;v!==0&&(S=hi(de)/c);let R=n-v;R!==0&&(C=rn(lt,w+6)/c);let A=1+1.25*(S*v+C*R);A<h&&(s=d,h=A,l=g+T+y*T)}}}}else console.warn(`BVH: Invalid build strategy value ${o} used.`);return{axis:s,pos:l}}function Ka(t,e,i,r){let n=0,o=t.offset;for(let s=e,l=e+i;s<l;s++)n+=t[(s-o)*6+r*2];return n/i}function on(t,e,i,r,n,o){let s=r,l=r+n-1,c=o.pos,h=o.axis*2,f=i.offset||0;for(;;){for(;s<=l&&i[(s-f)*6+h]<c;)s++;for(;s<=l&&i[(l-f)*6+h]>=c;)l--;if(s<l){for(let u=0;u<e;u++){let a=t[s*e+u];t[s*e+u]=t[l*e+u],t[l*e+u]=a}for(let u=0;u<6;u++){let a=s-f,d=l-f,g=i[a*6+u];i[a*6+u]=i[d*6+u],i[d*6+u]=g}s++,l--}else return s}}var Za=Math.pow(2,32),ct=new Float32Array(6),pi=new Float32Array(6);function Ja(t,e,i,r,n,o){let{maxDepth:s,verbose:l,targetLeafSize:c,_strictLeafSize:h=1/0,strategy:f,onProgress:u,useSharedArrayBuffer:a=!1}=n,d=t.primitiveBuffer,g=t.primitiveBufferStride,x=a?SharedArrayBuffer:ArrayBuffer,m=new x(32*Math.max(1,2*Math.ceil(r)-1)),T=new Float32Array(m),p=new Uint32Array(m),v=new Uint16Array(m),y=0,w=!1;return mi(e,i,r,ct,pi),C(i,r,0),m.slice(0,y*32);function I(R){u&&u((R-o.offset)/o.count)}function S(R,A,P){let _=R*2;p[R+6]=A,v[_+14]=P,v[_+15]=65535,I(A+P)}function C(R,A,P){let _=y++,M=_*8;T.set(ct,M),!w&&P>=s&&(w=!0,l&&console.warn(`BVH: Max depth of ${s} reached when generating BVH. Consider increasing maxDepth.`));let D=A>h;if(A<=c&&!D||P>=s){S(M,R,A);return}let N=nn(ct,pi,e,R,A,f),$=N.axis===-1?-1:on(d,g,e,R,A,N);if(N.axis===-1||$===R||$===R+A){if(!D){S(M,R,A);return}N.axis=Math.max(0,Nt(ct)),$=R+Math.max(1,Math.floor(A/2))}p[M+7]=N.axis;let xe=$-R;mi(e,R,xe,ct,pi),C(R,xe,P+1);let Ce=y-_;if(Ce>Za)throw new Error("MeshBVH: Cannot store relative child node offset greater than 32 bits.");p[M+6]=Ce;let Fe=A-xe;mi(e,$,Fe,ct,pi),C($,Fe,P+1)}}function an(t,e){let i=t.getRootRanges(e.range),r=i[0],n=i[i.length-1],o={offset:r.offset,count:n.offset+n.count-r.offset},s=new Float32Array(6*o.count);s.offset=o.offset,t.computePrimitiveBounds(o.offset,o.count,s),t._roots=i.map(l=>Ja(t,s,l.offset,l.count,e,o))}import{Box3 as tl}from"./three.module.js";var Be=class{constructor(e){this._getNewPrimitive=e,this._primitives=[]}getPrimitive(){let e=this._primitives;return e.length===0?this._getNewPrimitive():e.pop()}releasePrimitive(e){this._primitives.push(e)}};var Ur=class{constructor(){this.float32Array=null,this.uint16Array=null,this.uint32Array=null;let e=[],i=null;this.setBuffer=r=>{i&&e.push(i),i=r,this.float32Array=new Float32Array(r),this.uint16Array=new Uint16Array(r),this.uint32Array=new Uint32Array(r)},this.clearBuffer=()=>{i=null,this.float32Array=null,this.uint16Array=null,this.uint32Array=null,e.length!==0&&this.setBuffer(e.pop())}}},z=new Ur;var Ne,ft,ut=[],gi=new Be(()=>new tl);function ln(t,e,i,r,n,o){Ne=gi.getPrimitive(),ft=gi.getPrimitive(),ut.push(Ne,ft),z.setBuffer(t._roots[e]);let s=Hr(0,t.geometry,i,r,n,o);z.clearBuffer(),gi.releasePrimitive(Ne),gi.releasePrimitive(ft),ut.pop(),ut.pop();let l=ut.length;return l>0&&(ft=ut[l-1],Ne=ut[l-2]),s}function Hr(t,e,i,r,n=null,o=0,s=0){let{float32Array:l,uint16Array:c,uint32Array:h}=z,f=t*2;if(k(f,c)){let a=H(t,h),d=q(f,c);return j(t,l,Ne),r(a,d,!1,s,o+t/8,Ne)}else{let A=function(_){let{uint16Array:M,uint32Array:D}=z,N=_*2;for(;!k(N,M);)_=W(_),N=_*2;return H(_,D)},P=function(_){let{uint16Array:M,uint32Array:D}=z,N=_*2;for(;!k(N,M);)_=V(_,D),N=_*2;return H(_,D)+q(N,M)},a=W(t),d=V(t,h),g=a,x=d,m,T,p,v;if(n&&(p=Ne,v=ft,j(g,l,p),j(x,l,v),m=n(p),T=n(v),T<m)){g=d,x=a;let _=m;m=T,T=_,p=v}p||(p=Ne,j(g,l,p));let y=k(g*2,c),w=i(p,y,m,s+1,o+g/8),I;if(w===2){let _=A(g),D=P(g)-_;I=r(_,D,!0,s+1,o+g/8,p)}else I=w&&Hr(g,e,i,r,n,o,s+1);if(I)return!0;v=ft,j(x,l,v);let S=k(x*2,c),C=i(v,S,T,s+1,o+x/8),R;if(C===2){let _=A(x),D=P(x)-_;R=r(_,D,!0,s+1,o+x/8,v)}else R=C&&Hr(x,e,i,r,n,o,s+1);return!!R}}import{Box3 as zt,Matrix4 as il}from"./three.module.js";var Ot=new z.constructor,xi=new z.constructor,Oe=new Be(()=>new zt),ht=new zt,mt=new zt,Wr=new zt,Vr=new zt,Gr=!1;function cn(t,e,i,r){if(Gr)throw new Error("MeshBVH: Recursive calls to bvhcast not supported.");Gr=!0;let n=t._roots,o=e._roots,s,l=0,c=0,h=new il().copy(i).invert();for(let f=0,u=n.length;f<u;f++){Ot.setBuffer(n[f]),c=0;let a=Oe.getPrimitive();j(0,Ot.float32Array,a),a.applyMatrix4(h);for(let d=0,g=o.length;d<g&&(xi.setBuffer(o[d]),s=pe(0,0,i,h,r,l,c,0,0,a),xi.clearBuffer(),c+=o[d].byteLength/32,!s);d++);if(Oe.releasePrimitive(a),Ot.clearBuffer(),l+=n[f].byteLength/32,s)break}return Gr=!1,s}function pe(t,e,i,r,n,o=0,s=0,l=0,c=0,h=null,f=!1){let u,a;f?(u=xi,a=Ot):(u=Ot,a=xi);let d=u.float32Array,g=u.uint32Array,x=u.uint16Array,m=a.float32Array,T=a.uint32Array,p=a.uint16Array,v=t*2,y=e*2,w=k(v,x),I=k(y,p),S=!1;if(I&&w)f?S=n(H(e,T),q(e*2,p),H(t,g),q(t*2,x),c,s+e/8,l,o+t/8):S=n(H(t,g),q(t*2,x),H(e,T),q(e*2,p),l,o+t/8,c,s+e/8);else if(I){let C=Oe.getPrimitive();j(e,m,C),C.applyMatrix4(i);let R=W(t),A=V(t,g);j(R,d,ht),j(A,d,mt);let P=C.intersectsBox(ht),_=C.intersectsBox(mt);S=P&&pe(e,R,r,i,n,s,o,c,l+1,C,!f)||_&&pe(e,A,r,i,n,s,o,c,l+1,C,!f),Oe.releasePrimitive(C)}else{let C=W(e),R=V(e,T);j(C,m,Wr),j(R,m,Vr);let A=h.intersectsBox(Wr),P=h.intersectsBox(Vr);if(A&&P)S=pe(t,C,i,r,n,o,s,l,c+1,h,f)||pe(t,R,i,r,n,o,s,l,c+1,h,f);else if(A)if(w)S=pe(t,C,i,r,n,o,s,l,c+1,h,f);else{let _=Oe.getPrimitive();_.copy(Wr).applyMatrix4(i);let M=W(t),D=V(t,g);j(M,d,ht),j(D,d,mt);let N=_.intersectsBox(ht),$=_.intersectsBox(mt);S=N&&pe(C,M,r,i,n,s,o,c,l+1,_,!f)||$&&pe(C,D,r,i,n,s,o,c,l+1,_,!f),Oe.releasePrimitive(_)}else if(P)if(w)S=pe(t,R,i,r,n,o,s,l,c+1,h,f);else{let _=Oe.getPrimitive();_.copy(Vr).applyMatrix4(i);let M=W(t),D=V(t,g);j(M,d,ht),j(D,d,mt);let N=_.intersectsBox(ht),$=_.intersectsBox(mt);S=N&&pe(R,M,r,i,n,s,o,c,l+1,_,!f)||$&&pe(R,D,r,i,n,s,o,c,l+1,_,!f),Oe.releasePrimitive(_)}}return S}var yi=new class{constructor(){let t=null,e=null,i=null,r=!1;this.root=null,this.buffer=null,this.uint32Array=null,this.uint16Array=null,this.setBVH=(o,s)=>{if(r)throw new Error("BVHTraversalHelper: cannot call setBVH during an active traversal.");this.root=s,this.buffer=t=o._roots[s],this.uint16Array=i=new Uint16Array(t),this.uint32Array=e=new Uint32Array(t)},this.reset=()=>{this.root=null,this.buffer=t=null,this.uint16Array=i=null,this.uint32Array=e=null},this.getRangeStart=o=>{let s=o*2;for(;!k(s,i);)o=W(o),s=o*2;return H(o,e)},this.getRangeEnd=o=>{let s=o*2;for(;!k(s,i);)o=V(o,e),s=o*2;return H(o,e)+q(s,i)};let n=(o,s,l)=>{let c=s*2,h=k(c,i);if(!o(l,h,s)&&!h){let u=W(s),a=V(s,e);n(o,u,l+1),n(o,a,l+1)}};this.traverseBuffer=o=>{if(r)throw new Error("BVHTraversalHelper: cannot start a traversal during an active traversal.");r=!0;try{n(o,0,0)}finally{r=!1}},this.traverse=o=>{this.traverseBuffer((s,l,c)=>{if(l){let h=c*2,f=e[c+6],u=i[h+14];return o(s,l,new Float32Array(t,c*4,6),f,u)}else{let h=De(c,e);return o(s,l,new Float32Array(t,c*4,6),h)}})}}};var un=new rl,dt=new Float32Array(6),bi=class{constructor(){this._roots=null,this.primitiveBuffer=null,this.primitiveBufferStride=null}init(e){e={...fi,...e},"maxLeafSize"in e&&(console.warn('BVH: "maxLeafSize" option has been deprecated. Use "targetLeafSize", instead.'),e={...e,targetLeafSize:e.maxLeafSize}),an(this,e)}getRootRanges(){throw new Error("BVH: getRootRanges() not implemented")}writePrimitiveBounds(){throw new Error("BVH: writePrimitiveBounds() not implemented")}writePrimitiveRangeBounds(e,i,r,n){let o=1/0,s=1/0,l=1/0,c=-1/0,h=-1/0,f=-1/0;for(let u=e,a=e+i;u<a;u++){this.writePrimitiveBounds(u,dt,0);let[d,g,x,m,T,p]=dt;d<o&&(o=d),m>c&&(c=m),g<s&&(s=g),T>h&&(h=T),x<l&&(l=x),p>f&&(f=p)}return r[n+0]=o,r[n+1]=s,r[n+2]=l,r[n+3]=c,r[n+4]=h,r[n+5]=f,r}computePrimitiveBounds(e,i,r){let n=r.offset||0;for(let o=e,s=e+i;o<s;o++){this.writePrimitiveBounds(o,dt,0);let[l,c,h,f,u,a]=dt,d=(l+f)/2,g=(c+u)/2,x=(h+a)/2,m=(f-l)/2,T=(u-c)/2,p=(a-h)/2,v=(o-n)*6;r[v+0]=d,r[v+1]=m+(Math.abs(d)+m)*at,r[v+2]=g,r[v+3]=T+(Math.abs(g)+T)*at,r[v+4]=x,r[v+5]=p+(Math.abs(x)+p)*at}return r}shiftPrimitiveOffsets(e){let i=this._indirectBuffer;if(i)for(let r=0,n=i.length;r<n;r++)i[r]+=e;else{let r=this._roots;for(let n=0;n<r.length;n++){let o=r[n],s=new Uint32Array(o),l=new Uint16Array(o),c=o.byteLength/32;for(let h=0;h<c;h++){let f=8*h,u=2*f;k(u,l)&&(s[f+6]+=e)}}}}traverse(e,i=0){yi.setBVH(this,i),yi.traverse(e),yi.reset()}refit(){let e=this._roots;for(let i=0,r=e.length;i<r;i++){let n=e[i],o=new Uint32Array(n),s=new Uint16Array(n),l=new Float32Array(n),c=n.byteLength/32;for(let h=c-1;h>=0;h--){let f=h*8,u=f*2;if(k(u,s)){let d=H(f,o),g=q(u,s);this.writePrimitiveRangeBounds(d,g,dt,0),l.set(dt,f)}else{let d=W(f),g=V(f,o);for(let x=0;x<3;x++){let m=l[d+x],T=l[d+x+3],p=l[g+x],v=l[g+x+3];l[f+x]=m<p?m:p,l[f+x+3]=T>v?T:v}}}}}getBoundingBox(e){return e.makeEmpty(),this._roots.forEach(r=>{j(0,new Float32Array(r),un),e.union(un)}),e}shapecast(e){let{boundsTraverseOrder:i,intersectsBounds:r,intersectsRange:n,intersectsPrimitive:o,scratchPrimitive:s,iterate:l}=e;if(n&&o){let u=n;n=(a,d,g,x,m)=>u(a,d,g,x,m)?!0:l(a,d,this,o,g,x,s)}else n||(o?n=(u,a,d,g)=>l(u,a,this,o,d,g,s):n=(u,a,d)=>d);let c=!1,h=0,f=this._roots;for(let u=0,a=f.length;u<a;u++){let d=f[u];if(c=ln(this,u,r,n,i,h),c)break;h+=d.byteLength/32}return c}bvhcast(e,i,r){let{intersectsRanges:n}=r;return cn(this,e,i,n)}};import{Box3 as al}from"./three.module.js";function fn(){return typeof SharedArrayBuffer<"u"}import{BufferAttribute as sl}from"./three.module.js";function kt(t){return t.index?t.index.count:t.attributes.position.count}function ze(t){return kt(t)/3}function qr(t,e=ArrayBuffer){return t>65535?new Uint32Array(new e(4*t)):new Uint16Array(new e(2*t))}function hn(t,e){if(!t.index){let i=t.attributes.position.count,r=e.useSharedArrayBuffer?SharedArrayBuffer:ArrayBuffer,n=qr(i,r);t.setIndex(new sl(n,1));for(let o=0;o<i;o++)n[o]=o}}function nl(t,e,i){let r=kt(t)/i,n=e||t.drawRange,o=n.start/i,s=(n.start+n.count)/i,l=Math.max(0,o),c=Math.min(r,s)-l;return{offset:Math.floor(l),count:Math.floor(c)}}function ol(t,e){return t.groups.map(i=>({offset:i.start/e,count:i.count/e}))}function $r(t,e,i){let r=nl(t,e,i),n=ol(t,i);if(!n.length)return[r];let o=[],s=r.offset,l=r.offset+r.count,c=kt(t)/i,h=[];for(let a of n){let{offset:d,count:g}=a,x=d,m=isFinite(g)?g:c-d,T=d+m;x<l&&T>s&&(h.push({pos:Math.max(s,x),isStart:!0}),h.push({pos:Math.min(l,T),isStart:!1}))}h.sort((a,d)=>a.pos!==d.pos?a.pos-d.pos:a.type==="end"?-1:1);let f=0,u=null;for(let a of h){let d=a.pos;f!==0&&d!==u&&o.push({offset:u,count:d-u}),f+=a.isStart?1:-1,u=d}return o}function ll(t,e){let i=t[t.length-1],r=i.offset+i.count>2**16,n=t.reduce((h,f)=>h+f.count,0),o=r?4:2,s=e?new SharedArrayBuffer(n*o):new ArrayBuffer(n*o),l=r?new Uint32Array(s):new Uint16Array(s),c=0;for(let h=0;h<t.length;h++){let{offset:f,count:u}=t[h];for(let a=0;a<u;a++)l[c+a]=f+a;c+=u}return l}var Ti=class extends bi{get indirect(){return!!this._indirectBuffer}get primitiveStride(){return null}get primitiveBufferStride(){return this.indirect?1:this.primitiveStride}set primitiveBufferStride(e){}get primitiveBuffer(){return this.indirect?this._indirectBuffer:this.geometry.index.array}set primitiveBuffer(e){}constructor(e,i={}){if(e.isBufferGeometry){if(e.index&&e.index.isInterleavedBufferAttribute)throw new Error("BVH: InterleavedBufferAttribute is not supported for the index attribute.")}else throw new Error("BVH: Only BufferGeometries are supported.");if(i.useSharedArrayBuffer&&!fn())throw new Error("BVH: SharedArrayBuffer is not available.");super(),this.geometry=e,this.resolvePrimitiveIndex=i.indirect?r=>this._indirectBuffer[r]:r=>r,this.primitiveBuffer=null,this.primitiveBufferStride=null,this._indirectBuffer=null,i={...fi,...i},i[Bt]||this.init(i)}init(e){let{geometry:i,primitiveStride:r}=this;if(e.indirect){let n=$r(i,e.range,r),o=ll(n,e.useSharedArrayBuffer);this._indirectBuffer=o}else hn(i,e);super.init(e),!i.boundingBox&&e.setBoundingBox&&(i.boundingBox=this.getBoundingBox(new al))}getRootRanges(e){return this.indirect?[{offset:0,count:this._indirectBuffer.length}]:$r(this.geometry,e,this.primitiveStride)}raycastObject3D(){throw new Error("BVH: raycastObject3D() not implemented")}};import{BufferAttribute as zl,FrontSide as Gn,Ray as kl,Vector3 as Yn,Matrix4 as Ll}from"./three.module.js";import{Vector3 as ke,Matrix4 as gn,Line3 as vn}from"./three.module.js";import{Vector3 as cl}from"./three.module.js";var le=class{constructor(){this.min=1/0,this.max=-1/0}setFromPointsField(e,i){let r=1/0,n=-1/0;for(let o=0,s=e.length;o<s;o++){let c=e[o][i];r=c<r?c:r,n=c>n?c:n}this.min=r,this.max=n}setFromPoints(e,i){let r=1/0,n=-1/0;for(let o=0,s=i.length;o<s;o++){let l=i[o],c=e.dot(l);r=c<r?c:r,n=c>n?c:n}this.min=r,this.max=n}isSeparated(e){return this.min>e.max||e.min>this.max}};le.prototype.setFromBox=(function(){let t=new cl;return function(i,r){let n=r.min,o=r.max,s=1/0,l=-1/0;for(let c=0;c<=1;c++)for(let h=0;h<=1;h++)for(let f=0;f<=1;f++){t.x=n.x*c+o.x*(1-c),t.y=n.y*h+o.y*(1-h),t.z=n.z*f+o.z*(1-f);let u=i.dot(t);s=Math.min(u,s),l=Math.max(u,l)}this.min=s,this.max=l}})();import{Triangle as dl,Vector3 as ge,Vector2 as dn,Line3 as pt,Plane as pl}from"./three.module.js";import{Vector3 as We,Vector2 as ul,Plane as fl,Line3 as hl}from"./three.module.js";var ml=(function(){let t=new We,e=new We,i=new We;return function(n,o,s){let l=n.start,c=t,h=o.start,f=e;i.subVectors(l,h),t.subVectors(n.end,n.start),e.subVectors(o.end,o.start);let u=i.dot(f),a=f.dot(c),d=f.dot(f),g=i.dot(c),m=c.dot(c)*d-a*a,T,p;m!==0?T=(u*a-g*d)/m:T=0,p=(u+T*a)/d,s.x=T,s.y=p}})(),Lt=(function(){let t=new ul,e=new We,i=new We;return function(n,o,s,l){ml(n,o,t);let c=t.x,h=t.y;if(c>=0&&c<=1&&h>=0&&h<=1){n.at(c,s),o.at(h,l);return}else if(c>=0&&c<=1){h<0?o.at(0,l):o.at(1,l),n.closestPointToPoint(l,!0,s);return}else if(h>=0&&h<=1){c<0?n.at(0,s):n.at(1,s),o.closestPointToPoint(s,!0,l);return}else{let f;c<0?f=n.start:f=n.end;let u;h<0?u=o.start:u=o.end;let a=e,d=i;if(n.closestPointToPoint(u,!0,e),o.closestPointToPoint(f,!0,i),a.distanceToSquared(u)<=d.distanceToSquared(f)){s.copy(a),l.copy(u);return}else{s.copy(f),l.copy(d);return}}}})(),mn=(function(){let t=new We,e=new We,i=new fl,r=new hl;return function(o,s){let{radius:l,center:c}=o,{a:h,b:f,c:u}=s;if(r.start=h,r.end=f,r.closestPointToPoint(c,!0,t).distanceTo(c)<=l||(r.start=h,r.end=u,r.closestPointToPoint(c,!0,t).distanceTo(c)<=l)||(r.start=f,r.end=u,r.closestPointToPoint(c,!0,t).distanceTo(c)<=l))return!0;let x=s.getPlane(i);if(Math.abs(x.distanceToPoint(c))<=l){let T=x.projectPoint(c,e);if(s.containsPoint(T))return!0}return!1}})();var gl=["x","y","z"],Re=1e-15,pn=Re*Re;function he(t){return Math.abs(t)<Re}var ie=class extends dl{constructor(...e){super(...e),this.isExtendedTriangle=!0,this.satAxes=new Array(4).fill().map(()=>new ge),this.satBounds=new Array(4).fill().map(()=>new le),this.points=[this.a,this.b,this.c],this.plane=new pl,this.isDegenerateIntoSegment=!1,this.isDegenerateIntoPoint=!1,this.degenerateSegment=new pt,this.needsUpdate=!0}intersectsSphere(e){return mn(e,this)}update(){let e=this.a,i=this.b,r=this.c,n=this.points,o=this.satAxes,s=this.satBounds,l=o[0],c=s[0];this.getNormal(l),c.setFromPoints(l,n);let h=o[1],f=s[1];h.subVectors(e,i),f.setFromPoints(h,n);let u=o[2],a=s[2];u.subVectors(i,r),a.setFromPoints(u,n);let d=o[3],g=s[3];d.subVectors(r,e),g.setFromPoints(d,n);let x=h.length(),m=u.length(),T=d.length();this.isDegenerateIntoPoint=!1,this.isDegenerateIntoSegment=!1,x<Re?m<Re||T<Re?this.isDegenerateIntoPoint=!0:(this.isDegenerateIntoSegment=!0,this.degenerateSegment.start.copy(e),this.degenerateSegment.end.copy(r)):m<Re?T<Re?this.isDegenerateIntoPoint=!0:(this.isDegenerateIntoSegment=!0,this.degenerateSegment.start.copy(i),this.degenerateSegment.end.copy(e)):T<Re&&(this.isDegenerateIntoSegment=!0,this.degenerateSegment.start.copy(r),this.degenerateSegment.end.copy(i)),this.plane.setFromNormalAndCoplanarPoint(l,e),this.needsUpdate=!1}};ie.prototype.closestPointToSegment=(function(){let t=new ge,e=new ge,i=new pt;return function(n,o=null,s=null){this.needsUpdate&&this.update();let{start:l,end:c}=n,h=this.points,f,u=1/0,a=this.plane.distanceToPoint(l),d=this.plane.distanceToPoint(c);if(a*d<0&&this.plane.intersectLine(n,t)!==null&&this.containsPoint(t))return o&&o.copy(t),s&&s.copy(t),0;for(let g=0;g<3;g++){let x=(g+1)%3;i.start.copy(h[g]),i.end.copy(h[x]),Lt(i,n,t,e),f=t.distanceToSquared(e),f<u&&(u=f,o&&o.copy(t),s&&s.copy(e))}return this.closestPointToPoint(l,t),f=l.distanceToSquared(t),f<u&&(u=f,o&&o.copy(t),s&&s.copy(l)),this.closestPointToPoint(c,t),f=c.distanceToSquared(t),f<u&&(u=f,o&&o.copy(t),s&&s.copy(c)),Math.sqrt(u)}})();ie.prototype.intersectsTriangle=(function(){let t=new ie,e=new le,i=new le,r=new ge,n=new ge,o=new ge,s=new ge,l=new pt,c=new pt,h=new ge,f=new dn,u=new dn;function a(v,y,w,I){let S=r;!v.isDegenerateIntoPoint&&!v.isDegenerateIntoSegment?S.copy(v.plane.normal):S.copy(y.plane.normal);let C=v.satBounds,R=v.satAxes;for(let _=1;_<4;_++){let M=C[_],D=R[_];if(e.setFromPoints(D,y.points),M.isSeparated(e)||(s.copy(S).cross(D),e.setFromPoints(s,v.points),i.setFromPoints(s,y.points),e.isSeparated(i)))return!1}let A=y.satBounds,P=y.satAxes;for(let _=1;_<4;_++){let M=A[_],D=P[_];if(e.setFromPoints(D,v.points),M.isSeparated(e)||(s.crossVectors(S,D),e.setFromPoints(s,v.points),i.setFromPoints(s,y.points),e.isSeparated(i)))return!1}return w&&(I||console.warn("ExtendedTriangle.intersectsTriangle: Triangles are coplanar which does not support an output edge. Setting edge to 0, 0, 0."),w.start.set(0,0,0),w.end.set(0,0,0)),!0}function d(v,y,w,I,S,C,R,A,P,_,M){let D=R/(R-A);_.x=I+(S-I)*D,M.start.subVectors(y,v).multiplyScalar(D).add(v),D=R/(R-P),_.y=I+(C-I)*D,M.end.subVectors(w,v).multiplyScalar(D).add(v)}function g(v,y,w,I,S,C,R,A,P,_,M){if(S>0)d(v.c,v.a,v.b,I,y,w,P,R,A,_,M);else if(C>0)d(v.b,v.a,v.c,w,y,I,A,R,P,_,M);else if(A*P>0||R!=0)d(v.a,v.b,v.c,y,w,I,R,A,P,_,M);else if(A!=0)d(v.b,v.a,v.c,w,y,I,A,R,P,_,M);else if(P!=0)d(v.c,v.a,v.b,I,y,w,P,R,A,_,M);else return!0;return!1}function x(v,y,w,I){let S=y.degenerateSegment,C=v.plane.distanceToPoint(S.start),R=v.plane.distanceToPoint(S.end);return he(C)?he(R)?a(v,y,w,I):(w&&(w.start.copy(S.start),w.end.copy(S.start)),v.containsPoint(S.start)):he(R)?(w&&(w.start.copy(S.end),w.end.copy(S.end)),v.containsPoint(S.end)):v.plane.intersectLine(S,r)!=null?(w&&(w.start.copy(r),w.end.copy(r)),v.containsPoint(r)):!1}function m(v,y,w){let I=y.a;return he(v.plane.distanceToPoint(I))&&v.containsPoint(I)?(w&&(w.start.copy(I),w.end.copy(I)),!0):!1}function T(v,y,w){let I=v.degenerateSegment,S=y.a;return I.closestPointToPoint(S,!0,r),S.distanceToSquared(r)<pn?(w&&(w.start.copy(S),w.end.copy(S)),!0):!1}function p(v,y,w,I){if(v.isDegenerateIntoSegment)if(y.isDegenerateIntoSegment){let S=v.degenerateSegment,C=y.degenerateSegment,R=n,A=o;S.delta(R),C.delta(A);let P=r.subVectors(C.start,S.start),_=R.x*A.y-R.y*A.x;if(he(_))return!1;let M=(P.x*A.y-P.y*A.x)/_,D=-(R.x*P.y-R.y*P.x)/_;if(M<0||M>1||D<0||D>1)return!1;let N=S.start.z+R.z*M,$=C.start.z+A.z*D;return he(N-$)?(w&&(w.start.copy(S.start).addScaledVector(R,M),w.end.copy(S.start).addScaledVector(R,M)),!0):!1}else return y.isDegenerateIntoPoint?T(v,y,w):x(y,v,w,I);else{if(v.isDegenerateIntoPoint)return y.isDegenerateIntoPoint?y.a.distanceToSquared(v.a)<pn?(w&&(w.start.copy(v.a),w.end.copy(v.a)),!0):!1:y.isDegenerateIntoSegment?T(y,v,w):m(y,v,w);if(y.isDegenerateIntoPoint)return m(v,y,w);if(y.isDegenerateIntoSegment)return x(v,y,w,I)}}return function(y,w=null,I=!1){this.needsUpdate&&this.update(),y.isExtendedTriangle?y.needsUpdate&&y.update():(t.copy(y),t.update(),y=t);let S=p(this,y,w,I);if(S!==void 0)return S;let C=this.plane,R=y.plane,A=R.distanceToPoint(this.a),P=R.distanceToPoint(this.b),_=R.distanceToPoint(this.c);he(A)&&(A=0),he(P)&&(P=0),he(_)&&(_=0);let M=A*P,D=A*_;if(M>0&&D>0)return!1;let N=C.distanceToPoint(y.a),$=C.distanceToPoint(y.b),xe=C.distanceToPoint(y.c);he(N)&&(N=0),he($)&&($=0),he(xe)&&(xe=0);let Ce=N*$,Fe=N*xe;if(Ce>0&&Fe>0)return!1;n.copy(C.normal),o.copy(R.normal);let nt=n.cross(o),He=0,Nr=Math.abs(nt.x),Js=Math.abs(nt.y);Js>Nr&&(Nr=Js,He=1),Math.abs(nt.z)>Nr&&(He=2);let ot=gl[He],Ua=this.a[ot],Ha=this.b[ot],Wa=this.c[ot],Va=y.a[ot],Ga=y.b[ot],qa=y.c[ot];if(g(this,Ua,Ha,Wa,M,D,A,P,_,f,l))return a(this,y,w,I);if(g(y,Va,Ga,qa,Ce,Fe,N,$,xe,u,c))return a(this,y,w,I);if(f.y<f.x){let Or=f.y;f.y=f.x,f.x=Or,h.copy(l.start),l.start.copy(l.end),l.end.copy(h)}if(u.y<u.x){let Or=u.y;u.y=u.x,u.x=Or,h.copy(c.start),c.start.copy(c.end),c.end.copy(h)}return f.y<u.x||u.y<f.x?!1:(w&&(u.x>f.x?w.start.copy(c.start):w.start.copy(l.start),u.y<f.y?w.end.copy(c.end):w.end.copy(l.end)),!0)}})();ie.prototype.distanceToPoint=(function(){let t=new ge;return function(i){return this.closestPointToPoint(i,t),i.distanceTo(t)}})();ie.prototype.distanceToTriangle=(function(){let t=new ge,e=new ge,i=["a","b","c"],r=new pt,n=new pt;return function(s,l=null,c=null){let h=l||c?r:null;if(this.intersectsTriangle(s,h,!0))return(l||c)&&(l&&h.getCenter(l),c&&h.getCenter(c)),0;let f=1/0;for(let u=0;u<3;u++){let a,d=i[u],g=s[d];this.closestPointToPoint(g,t),a=g.distanceToSquared(t),a<f&&(f=a,l&&l.copy(t),c&&c.copy(g));let x=this[d];s.closestPointToPoint(x,t),a=x.distanceToSquared(t),a<f&&(f=a,l&&l.copy(x),c&&c.copy(t))}for(let u=0;u<3;u++){let a=i[u],d=i[(u+1)%3];r.set(this[a],this[d]);for(let g=0;g<3;g++){let x=i[g],m=i[(g+1)%3];n.set(s[x],s[m]),Lt(r,n,t,e);let T=t.distanceToSquared(e);T<f&&(f=T,l&&l.copy(t),c&&c.copy(e))}}return Math.sqrt(f)}})();var Q=class{constructor(e,i,r){this.isOrientedBox=!0,this.min=new ke,this.max=new ke,this.matrix=new gn,this.invMatrix=new gn,this.points=new Array(8).fill().map(()=>new ke),this.satAxes=new Array(3).fill().map(()=>new ke),this.satBounds=new Array(3).fill().map(()=>new le),this.alignedSatBounds=new Array(3).fill().map(()=>new le),this.needsUpdate=!1,e&&this.min.copy(e),i&&this.max.copy(i),r&&this.matrix.copy(r)}set(e,i,r){this.min.copy(e),this.max.copy(i),this.matrix.copy(r),this.needsUpdate=!0}copy(e){this.min.copy(e.min),this.max.copy(e.max),this.matrix.copy(e.matrix),this.needsUpdate=!0}};Q.prototype.update=(function(){return function(){let e=this.matrix,i=this.min,r=this.max,n=this.points;for(let h=0;h<=1;h++)for(let f=0;f<=1;f++)for(let u=0;u<=1;u++){let a=1*h|2*f|4*u,d=n[a];d.x=h?r.x:i.x,d.y=f?r.y:i.y,d.z=u?r.z:i.z,d.applyMatrix4(e)}let o=this.satBounds,s=this.satAxes,l=n[0];for(let h=0;h<3;h++){let f=s[h],u=o[h],a=1<<h,d=n[a];f.subVectors(l,d),u.setFromPoints(f,n)}let c=this.alignedSatBounds;c[0].setFromPointsField(n,"x"),c[1].setFromPointsField(n,"y"),c[2].setFromPointsField(n,"z"),this.invMatrix.copy(this.matrix).invert(),this.needsUpdate=!1}})();Q.prototype.intersectsBox=(function(){let t=new le;return function(i){this.needsUpdate&&this.update();let r=i.min,n=i.max,o=this.satBounds,s=this.satAxes,l=this.alignedSatBounds;if(t.min=r.x,t.max=n.x,l[0].isSeparated(t)||(t.min=r.y,t.max=n.y,l[1].isSeparated(t))||(t.min=r.z,t.max=n.z,l[2].isSeparated(t)))return!1;for(let c=0;c<3;c++){let h=s[c],f=o[c];if(t.setFromBox(h,i),f.isSeparated(t))return!1}return!0}})();Q.prototype.intersectsTriangle=(function(){let t=new ie,e=new Array(3),i=new le,r=new le,n=new ke;return function(s){this.needsUpdate&&this.update(),s.isExtendedTriangle?s.needsUpdate&&s.update():(t.copy(s),t.update(),s=t);let l=this.satBounds,c=this.satAxes;e[0]=s.a,e[1]=s.b,e[2]=s.c;for(let a=0;a<3;a++){let d=l[a],g=c[a];if(i.setFromPoints(g,e),d.isSeparated(i))return!1}let h=s.satBounds,f=s.satAxes,u=this.points;for(let a=0;a<3;a++){let d=h[a],g=f[a];if(i.setFromPoints(g,u),d.isSeparated(i))return!1}for(let a=0;a<3;a++){let d=c[a];for(let g=0;g<4;g++){let x=f[g];if(n.crossVectors(d,x),i.setFromPoints(n,e),r.setFromPoints(n,u),i.isSeparated(r))return!1}}return!0}})();Q.prototype.closestPointToPoint=(function(){return function(e,i){return this.needsUpdate&&this.update(),i.copy(e).applyMatrix4(this.invMatrix).clamp(this.min,this.max).applyMatrix4(this.matrix),i}})();Q.prototype.distanceToPoint=(function(){let t=new ke;return function(i){return this.closestPointToPoint(i,t),i.distanceTo(t)}})();Q.prototype.distanceToBox=(function(){let t=["x","y","z"],e=new Array(12).fill().map(()=>new vn),i=new Array(12).fill().map(()=>new vn),r=new ke,n=new ke;return function(s,l=0,c=null,h=null){if(this.needsUpdate&&this.update(),this.intersectsBox(s))return(c||h)&&(s.getCenter(n),this.closestPointToPoint(n,r),s.closestPointToPoint(r,n),c&&c.copy(r),h&&h.copy(n)),0;let f=l*l,u=s.min,a=s.max,d=this.points,g=1/0;for(let m=0;m<8;m++){let T=d[m];n.copy(T).clamp(u,a);let p=T.distanceToSquared(n);if(p<g&&(g=p,c&&c.copy(T),h&&h.copy(n),p<f))return Math.sqrt(p)}let x=0;for(let m=0;m<3;m++)for(let T=0;T<=1;T++)for(let p=0;p<=1;p++){let v=(m+1)%3,y=(m+2)%3,w=T<<v|p<<y,I=1<<m|T<<v|p<<y,S=d[w],C=d[I];e[x].set(S,C);let A=t[m],P=t[v],_=t[y],M=i[x],D=M.start,N=M.end;D[A]=u[A],D[P]=T?u[P]:a[P],D[_]=p?u[_]:a[_],N[A]=a[A],N[P]=T?u[P]:a[P],N[_]=p?u[_]:a[_],x++}for(let m=0;m<=1;m++)for(let T=0;T<=1;T++)for(let p=0;p<=1;p++){n.x=m?a.x:u.x,n.y=T?a.y:u.y,n.z=p?a.z:u.z,this.closestPointToPoint(n,r);let v=n.distanceToSquared(r);if(v<g&&(g=v,c&&c.copy(r),h&&h.copy(n),v<f))return Math.sqrt(v)}for(let m=0;m<12;m++){let T=e[m];for(let p=0;p<12;p++){let v=i[p];Lt(T,v,r,n);let y=r.distanceToSquared(n);if(y<g&&(g=y,c&&c.copy(r),h&&h.copy(n),y<f))return Math.sqrt(y)}}return Math.sqrt(g)}})();var jr=class extends Be{constructor(){super(()=>new ie)}},oe=new jr;import{Vector3 as xn}from"./three.module.js";var Ut=new xn,Yr=new xn;function yn(t,e,i={},r=0,n=1/0){let o=r*r,s=n*n,l=1/0,c=null;if(t.shapecast({boundsTraverseOrder:f=>(Ut.copy(e).clamp(f.min,f.max),Ut.distanceToSquared(e)),intersectsBounds:(f,u,a)=>a<l&&a<s,intersectsTriangle:(f,u)=>{f.closestPointToPoint(e,Ut);let a=e.distanceToSquared(Ut);return a<l&&(Yr.copy(Ut),l=a,c=u),a<o}}),l===1/0)return null;let h=Math.sqrt(l);return i.point?i.point.copy(Yr):i.point=Yr.clone(),i.distance=h,i.faceIndex=c,i}import{Vector3 as Te,Vector2 as Vt,Triangle as Ht,DoubleSide as vl,BackSide as xl,REVISION as An}from"./three.module.js";var wi=parseInt(An)>=169,yl=parseInt(An)<=161,Ve=new Te,Ge=new Te,qe=new Te,Si=new Vt,_i=new Vt,Ai=new Vt,bn=new Te,Tn=new Te,wn=new Te,Wt=new Te;function bl(t,e,i,r,n,o,s,l){let c;if(o===xl?c=t.intersectTriangle(r,i,e,!0,n):c=t.intersectTriangle(e,i,r,o!==vl,n),c===null)return null;let h=t.origin.distanceTo(n);return h<s||h>l?null:{distance:h,point:n.clone()}}function Sn(t,e,i,r,n,o,s,l,c,h,f){Ve.fromBufferAttribute(e,o),Ge.fromBufferAttribute(e,s),qe.fromBufferAttribute(e,l);let u=bl(t,Ve,Ge,qe,Wt,c,h,f);if(u){if(r){Si.fromBufferAttribute(r,o),_i.fromBufferAttribute(r,s),Ai.fromBufferAttribute(r,l),u.uv=new Vt;let d=Ht.getInterpolation(Wt,Ve,Ge,qe,Si,_i,Ai,u.uv);wi||(u.uv=d)}if(n){Si.fromBufferAttribute(n,o),_i.fromBufferAttribute(n,s),Ai.fromBufferAttribute(n,l),u.uv1=new Vt;let d=Ht.getInterpolation(Wt,Ve,Ge,qe,Si,_i,Ai,u.uv1);wi||(u.uv1=d),yl&&(u.uv2=u.uv1)}if(i){bn.fromBufferAttribute(i,o),Tn.fromBufferAttribute(i,s),wn.fromBufferAttribute(i,l),u.normal=new Te;let d=Ht.getInterpolation(Wt,Ve,Ge,qe,bn,Tn,wn,u.normal);u.normal.dot(t.direction)>0&&u.normal.multiplyScalar(-1),wi||(u.normal=d)}let a={a:o,b:s,c:l,normal:new Te,materialIndex:0};if(Ht.getNormal(Ve,Ge,qe,a.normal),u.face=a,u.faceIndex=o,wi){let d=new Te;Ht.getBarycoord(Wt,Ve,Ge,qe,d),u.barycoord=d}}return u}function _n(t){return t&&t.isMaterial?t.side:t}function gt(t,e,i,r,n,o,s){let l=r*3,c=l+0,h=l+1,f=l+2,{index:u,groups:a}=t;t.index&&(c=u.getX(c),h=u.getX(h),f=u.getX(f));let{position:d,normal:g,uv:x,uv1:m}=t.attributes;if(Array.isArray(e)){let T=r*3;for(let p=0,v=a.length;p<v;p++){let{start:y,count:w,materialIndex:I}=a[p];if(T>=y&&T<y+w){let S=_n(e[I]),C=Sn(i,d,g,x,m,c,h,f,S,o,s);if(C)if(C.faceIndex=r,C.face.materialIndex=I,n)n.push(C);else return C}}}else{let T=_n(e),p=Sn(i,d,g,x,m,c,h,f,T,o,s);if(p)if(p.faceIndex=r,p.face.materialIndex=0,n)n.push(p);else return p}return null}import{Vector2 as Nm,Vector3 as Om,Triangle as zm}from"./three.module.js";function Y(t,e,i,r){let n=t.a,o=t.b,s=t.c,l=e,c=e+1,h=e+2;i&&(l=i.getX(l),c=i.getX(c),h=i.getX(h)),n.x=r.getX(l),n.y=r.getY(l),n.z=r.getZ(l),o.x=r.getX(c),o.y=r.getY(c),o.z=r.getZ(c),s.x=r.getX(h),s.y=r.getY(h),s.z=r.getZ(h)}function In(t,e,i,r,n,o,s,l){let{geometry:c,_indirectBuffer:h}=t;for(let f=r,u=r+n;f<u;f++)gt(c,e,i,f,o,s,l)}function Cn(t,e,i,r,n,o,s){let{geometry:l,_indirectBuffer:c}=t,h=1/0,f=null;for(let u=r,a=r+n;u<a;u++){let d;d=gt(l,e,i,u,null,o,s),d&&d.distance<h&&(f=d,h=d.distance)}return f}function Rn(t,e,i,r,n,o,s){let{geometry:l}=i,{index:c}=l,h=l.attributes.position;for(let f=t,u=e+t;f<u;f++){let a;if(a=f,Y(s,a*3,c,h),s.needsUpdate=!0,r(s,a,n,o))return!0}return!1}function Pn(t,e=null){e&&Array.isArray(e)&&(e=new Set(e));let i=t.geometry,r=i.index?i.index.array:null,n=i.attributes.position,o,s,l,c,h=0,f=t._roots;for(let a=0,d=f.length;a<d;a++)o=f[a],s=new Uint32Array(o),l=new Uint16Array(o),c=new Float32Array(o),u(0,h),h+=o.byteLength;function u(a,d,g=!1){let x=a*2;if(k(x,l)){let m=H(a,s),T=q(x,l),p=1/0,v=1/0,y=1/0,w=-1/0,I=-1/0,S=-1/0;for(let C=3*m,R=3*(m+T);C<R;C++){let A=r[C],P=n.getX(A),_=n.getY(A),M=n.getZ(A);P<p&&(p=P),P>w&&(w=P),_<v&&(v=_),_>I&&(I=_),M<y&&(y=M),M>S&&(S=M)}return c[a+0]!==p||c[a+1]!==v||c[a+2]!==y||c[a+3]!==w||c[a+4]!==I||c[a+5]!==S?(c[a+0]=p,c[a+1]=v,c[a+2]=y,c[a+3]=w,c[a+4]=I,c[a+5]=S,!0):!1}else{let m=W(a),T=V(a,s),p=g,v=!1,y=!1;if(e){if(!p){let A=m/8+d/32,P=T/8+d/32;v=e.has(A),y=e.has(P),p=!v&&!y}}else v=!0,y=!0;let w=p||v,I=p||y,S=!1;w&&(S=u(m,d,p));let C=!1;I&&(C=u(T,d,p));let R=S||C;if(R)for(let A=0;A<3;A++){let P=m+A,_=T+A,M=c[P],D=c[P+3],N=c[_],$=c[_+3];c[a+A]=M<N?M:N,c[a+A+3]=D>$?D:$}return R}}}function se(t,e,i,r,n){let o,s,l,c,h,f,u=1/i.direction.x,a=1/i.direction.y,d=1/i.direction.z,g=i.origin.x,x=i.origin.y,m=i.origin.z,T=e[t],p=e[t+3],v=e[t+1],y=e[t+3+1],w=e[t+2],I=e[t+3+2];return u>=0?(o=(T-g)*u,s=(p-g)*u):(o=(p-g)*u,s=(T-g)*u),a>=0?(l=(v-x)*a,c=(y-x)*a):(l=(y-x)*a,c=(v-x)*a),o>c||l>s||((l>o||isNaN(o))&&(o=l),(c<s||isNaN(s))&&(s=c),d>=0?(h=(w-m)*d,f=(I-m)*d):(h=(I-m)*d,f=(w-m)*d),o>f||h>s)?!1:((h>o||o!==o)&&(o=h),(f<s||s!==s)&&(s=f),o<=n&&s>=r)}function Mn(t,e,i,r,n,o,s,l){let{geometry:c,_indirectBuffer:h}=t;for(let f=r,u=r+n;f<u;f++){let a=h?h[f]:f;gt(c,e,i,a,o,s,l)}}function Fn(t,e,i,r,n,o,s){let{geometry:l,_indirectBuffer:c}=t,h=1/0,f=null;for(let u=r,a=r+n;u<a;u++){let d;d=gt(l,e,i,c?c[u]:u,null,o,s),d&&d.distance<h&&(f=d,h=d.distance)}return f}function Dn(t,e,i,r,n,o,s){let{geometry:l}=i,{index:c}=l,h=l.attributes.position;for(let f=t,u=e+t;f<u;f++){let a;if(a=i.resolveTriangleIndex(f),Y(s,a*3,c,h),s.needsUpdate=!0,r(s,a,n,o))return!0}return!1}function En(t,e,i,r,n,o,s){z.setBuffer(t._roots[e]),se(0,z.float32Array,r,o,s)&&Xr(0,t,i,r,n,o,s),z.clearBuffer()}function Xr(t,e,i,r,n,o,s){let{float32Array:l,uint16Array:c,uint32Array:h}=z,f=t*2;if(k(f,c)){let a=H(t,h),d=q(f,c);In(e,i,r,a,d,n,o,s)}else{let a=W(t);se(a,l,r,o,s)&&Xr(a,e,i,r,n,o,s);let d=V(t,h);se(d,l,r,o,s)&&Xr(d,e,i,r,n,o,s)}}var Tl=["x","y","z"];function Bn(t,e,i,r,n,o){z.setBuffer(t._roots[e]);let s=null;return se(0,z.float32Array,r,n,o)&&(s=Qr(0,t,i,r,n,o)),z.clearBuffer(),s}function Qr(t,e,i,r,n,o){let{float32Array:s,uint16Array:l,uint32Array:c}=z,h=t*2;if(k(h,l)){let u=H(t,c),a=q(h,l);return Cn(e,i,r,u,a,n,o)}else{let u=De(t,c),a=Tl[u],g=r.direction[a]>=0,x,m;g?(x=W(t),m=V(t,c)):(x=V(t,c),m=W(t));let p=se(x,s,r,n,o)?Qr(x,e,i,r,n,o):null;if(p){let w=p.point[a];if(g?w<=s[m+u]:w>=s[m+u+3])return p}let y=se(m,s,r,n,o)?Qr(m,e,i,r,n,o):null;return p&&y?p.distance<=y.distance?p:y:p||y||null}}import{Box3 as wl,Matrix4 as Sl}from"./three.module.js";var Ii=new wl,vt=new ie,xt=new ie,Gt=new Sl,Nn=new Q,Ci=new Q;function On(t,e,i,r){z.setBuffer(t._roots[e]);let n=Kr(0,t,i,r);return z.clearBuffer(),n}function Kr(t,e,i,r,n=null){let{float32Array:o,uint16Array:s,uint32Array:l}=z,c=t*2;if(n===null&&(i.boundingBox||i.computeBoundingBox(),Nn.set(i.boundingBox.min,i.boundingBox.max,r),n=Nn),k(c,s)){let f=e.geometry,u=f.index,a=f.attributes.position,d=i.index,g=i.attributes.position,x=H(t,l),m=q(c,s);if(Gt.copy(r).invert(),i.boundsTree)return j(t,o,Ci),Ci.matrix.copy(Gt),Ci.needsUpdate=!0,i.boundsTree.shapecast({intersectsBounds:p=>Ci.intersectsBox(p),intersectsTriangle:p=>{p.a.applyMatrix4(r),p.b.applyMatrix4(r),p.c.applyMatrix4(r),p.needsUpdate=!0;for(let v=x*3,y=(m+x)*3;v<y;v+=3)if(Y(xt,v,u,a),xt.needsUpdate=!0,p.intersectsTriangle(xt))return!0;return!1}});{let T=ze(i);for(let p=x*3,v=(m+x)*3;p<v;p+=3){Y(vt,p,u,a),vt.a.applyMatrix4(Gt),vt.b.applyMatrix4(Gt),vt.c.applyMatrix4(Gt),vt.needsUpdate=!0;for(let y=0,w=T*3;y<w;y+=3)if(Y(xt,y,d,g),xt.needsUpdate=!0,vt.intersectsTriangle(xt))return!0}}}else{let f=W(t),u=V(t,l);return j(f,o,Ii),!!(n.intersectsBox(Ii)&&Kr(f,e,i,r,n)||(j(u,o,Ii),n.intersectsBox(Ii)&&Kr(u,e,i,r,n)))}}import{Matrix4 as _l,Vector3 as Pi}from"./three.module.js";var Ri=new _l,Zr=new Q,qt=new Q,Al=new Pi,Il=new Pi,Cl=new Pi,Rl=new Pi;function zn(t,e,i,r={},n={},o=0,s=1/0){e.boundingBox||e.computeBoundingBox(),Zr.set(e.boundingBox.min,e.boundingBox.max,i),Zr.needsUpdate=!0;let l=t.geometry,c=l.attributes.position,h=l.index,f=e.attributes.position,u=e.index,a=oe.getPrimitive(),d=oe.getPrimitive(),g=Al,x=Il,m=null,T=null;n&&(m=Cl,T=Rl);let p=1/0,v=null,y=null;return Ri.copy(i).invert(),qt.matrix.copy(Ri),t.shapecast({boundsTraverseOrder:w=>Zr.distanceToBox(w),intersectsBounds:(w,I,S)=>S<p&&S<s?(I&&(qt.min.copy(w.min),qt.max.copy(w.max),qt.needsUpdate=!0),!0):!1,intersectsRange:(w,I)=>{if(e.boundsTree)return e.boundsTree.shapecast({boundsTraverseOrder:C=>qt.distanceToBox(C),intersectsBounds:(C,R,A)=>A<p&&A<s,intersectsRange:(C,R)=>{for(let A=C,P=C+R;A<P;A++){Y(d,3*A,u,f),d.a.applyMatrix4(i),d.b.applyMatrix4(i),d.c.applyMatrix4(i),d.needsUpdate=!0;for(let _=w,M=w+I;_<M;_++){Y(a,3*_,h,c),a.needsUpdate=!0;let D=a.distanceToTriangle(d,g,m);if(D<p&&(x.copy(g),T&&T.copy(m),p=D,v=_,y=A),D<o)return!0}}}});{let S=ze(e);for(let C=0,R=S;C<R;C++){Y(d,3*C,u,f),d.a.applyMatrix4(i),d.b.applyMatrix4(i),d.c.applyMatrix4(i),d.needsUpdate=!0;for(let A=w,P=w+I;A<P;A++){Y(a,3*A,h,c),a.needsUpdate=!0;let _=a.distanceToTriangle(d,g,m);if(_<p&&(x.copy(g),T&&T.copy(m),p=_,v=A,y=C),_<o)return!0}}}}}),oe.releasePrimitive(a),oe.releasePrimitive(d),p===1/0?null:(r.point?r.point.copy(x):r.point=x.clone(),r.distance=p,r.faceIndex=v,n&&(n.point?n.point.copy(T):n.point=T.clone(),n.point.applyMatrix4(Ri),x.applyMatrix4(Ri),n.distance=x.sub(n.point).length(),n.faceIndex=y),r)}function kn(t,e=null){e&&Array.isArray(e)&&(e=new Set(e));let i=t.geometry,r=i.index?i.index.array:null,n=i.attributes.position,o,s,l,c,h=0,f=t._roots;for(let a=0,d=f.length;a<d;a++)o=f[a],s=new Uint32Array(o),l=new Uint16Array(o),c=new Float32Array(o),u(0,h),h+=o.byteLength;function u(a,d,g=!1){let x=a*2;if(k(x,l)){let m=H(a,s),T=q(x,l),p=1/0,v=1/0,y=1/0,w=-1/0,I=-1/0,S=-1/0;for(let C=m,R=m+T;C<R;C++){let A=3*t.resolveTriangleIndex(C);for(let P=0;P<3;P++){let _=A+P;_=r?r[_]:_;let M=n.getX(_),D=n.getY(_),N=n.getZ(_);M<p&&(p=M),M>w&&(w=M),D<v&&(v=D),D>I&&(I=D),N<y&&(y=N),N>S&&(S=N)}}return c[a+0]!==p||c[a+1]!==v||c[a+2]!==y||c[a+3]!==w||c[a+4]!==I||c[a+5]!==S?(c[a+0]=p,c[a+1]=v,c[a+2]=y,c[a+3]=w,c[a+4]=I,c[a+5]=S,!0):!1}else{let m=W(a),T=V(a,s),p=g,v=!1,y=!1;if(e){if(!p){let A=m/8+d/32,P=T/8+d/32;v=e.has(A),y=e.has(P),p=!v&&!y}}else v=!0,y=!0;let w=p||v,I=p||y,S=!1;w&&(S=u(m,d,p));let C=!1;I&&(C=u(T,d,p));let R=S||C;if(R)for(let A=0;A<3;A++){let P=m+A,_=T+A,M=c[P],D=c[P+3],N=c[_],$=c[_+3];c[a+A]=M<N?M:N,c[a+A+3]=D>$?D:$}return R}}}function Ln(t,e,i,r,n,o,s){z.setBuffer(t._roots[e]),se(0,z.float32Array,r,o,s)&&Jr(0,t,i,r,n,o,s),z.clearBuffer()}function Jr(t,e,i,r,n,o,s){let{float32Array:l,uint16Array:c,uint32Array:h}=z,f=t*2;if(k(f,c)){let a=H(t,h),d=q(f,c);Mn(e,i,r,a,d,n,o,s)}else{let a=W(t);se(a,l,r,o,s)&&Jr(a,e,i,r,n,o,s);let d=V(t,h);se(d,l,r,o,s)&&Jr(d,e,i,r,n,o,s)}}var Pl=["x","y","z"];function Un(t,e,i,r,n,o){z.setBuffer(t._roots[e]);let s=null;return se(0,z.float32Array,r,n,o)&&(s=es(0,t,i,r,n,o)),z.clearBuffer(),s}function es(t,e,i,r,n,o){let{float32Array:s,uint16Array:l,uint32Array:c}=z,h=t*2;if(k(h,l)){let u=H(t,c),a=q(h,l);return Fn(e,i,r,u,a,n,o)}else{let u=De(t,c),a=Pl[u],g=r.direction[a]>=0,x,m;g?(x=W(t),m=V(t,c)):(x=V(t,c),m=W(t));let p=se(x,s,r,n,o)?es(x,e,i,r,n,o):null;if(p){let w=p.point[a];if(g?w<=s[m+u]:w>=s[m+u+3])return p}let y=se(m,s,r,n,o)?es(m,e,i,r,n,o):null;return p&&y?p.distance<=y.distance?p:y:p||y||null}}import{Box3 as Ml,Matrix4 as Fl}from"./three.module.js";var Mi=new Ml,yt=new ie,bt=new ie,$t=new Fl,Hn=new Q,Fi=new Q;function Wn(t,e,i,r){z.setBuffer(t._roots[e]);let n=ts(0,t,i,r);return z.clearBuffer(),n}function ts(t,e,i,r,n=null){let{float32Array:o,uint16Array:s,uint32Array:l}=z,c=t*2;if(n===null&&(i.boundingBox||i.computeBoundingBox(),Hn.set(i.boundingBox.min,i.boundingBox.max,r),n=Hn),k(c,s)){let f=e.geometry,u=f.index,a=f.attributes.position,d=i.index,g=i.attributes.position,x=H(t,l),m=q(c,s);if($t.copy(r).invert(),i.boundsTree)return j(t,o,Fi),Fi.matrix.copy($t),Fi.needsUpdate=!0,i.boundsTree.shapecast({intersectsBounds:p=>Fi.intersectsBox(p),intersectsTriangle:p=>{p.a.applyMatrix4(r),p.b.applyMatrix4(r),p.c.applyMatrix4(r),p.needsUpdate=!0;for(let v=x,y=m+x;v<y;v++)if(Y(bt,3*e.resolveTriangleIndex(v),u,a),bt.needsUpdate=!0,p.intersectsTriangle(bt))return!0;return!1}});{let T=ze(i);for(let p=x,v=m+x;p<v;p++){let y=e.resolveTriangleIndex(p);Y(yt,3*y,u,a),yt.a.applyMatrix4($t),yt.b.applyMatrix4($t),yt.c.applyMatrix4($t),yt.needsUpdate=!0;for(let w=0,I=T*3;w<I;w+=3)if(Y(bt,w,d,g),bt.needsUpdate=!0,yt.intersectsTriangle(bt))return!0}}}else{let f=W(t),u=V(t,l);return j(f,o,Mi),!!(n.intersectsBox(Mi)&&ts(f,e,i,r,n)||(j(u,o,Mi),n.intersectsBox(Mi)&&ts(u,e,i,r,n)))}}import{Matrix4 as Dl,Vector3 as Ei}from"./three.module.js";var Di=new Dl,is=new Q,jt=new Q,El=new Ei,Bl=new Ei,Nl=new Ei,Ol=new Ei;function Vn(t,e,i,r={},n={},o=0,s=1/0){e.boundingBox||e.computeBoundingBox(),is.set(e.boundingBox.min,e.boundingBox.max,i),is.needsUpdate=!0;let l=t.geometry,c=l.attributes.position,h=l.index,f=e.attributes.position,u=e.index,a=oe.getPrimitive(),d=oe.getPrimitive(),g=El,x=Bl,m=null,T=null;n&&(m=Nl,T=Ol);let p=1/0,v=null,y=null;return Di.copy(i).invert(),jt.matrix.copy(Di),t.shapecast({boundsTraverseOrder:w=>is.distanceToBox(w),intersectsBounds:(w,I,S)=>S<p&&S<s?(I&&(jt.min.copy(w.min),jt.max.copy(w.max),jt.needsUpdate=!0),!0):!1,intersectsRange:(w,I)=>{if(e.boundsTree){let S=e.boundsTree;return S.shapecast({boundsTraverseOrder:C=>jt.distanceToBox(C),intersectsBounds:(C,R,A)=>A<p&&A<s,intersectsRange:(C,R)=>{for(let A=C,P=C+R;A<P;A++){let _=S.resolveTriangleIndex(A);Y(d,3*_,u,f),d.a.applyMatrix4(i),d.b.applyMatrix4(i),d.c.applyMatrix4(i),d.needsUpdate=!0;for(let M=w,D=w+I;M<D;M++){let N=t.resolveTriangleIndex(M);Y(a,3*N,h,c),a.needsUpdate=!0;let $=a.distanceToTriangle(d,g,m);if($<p&&(x.copy(g),T&&T.copy(m),p=$,v=M,y=A),$<o)return!0}}}})}else{let S=ze(e);for(let C=0,R=S;C<R;C++){Y(d,3*C,u,f),d.a.applyMatrix4(i),d.b.applyMatrix4(i),d.c.applyMatrix4(i),d.needsUpdate=!0;for(let A=w,P=w+I;A<P;A++){let _=t.resolveTriangleIndex(A);Y(a,3*_,h,c),a.needsUpdate=!0;let M=a.distanceToTriangle(d,g,m);if(M<p&&(x.copy(g),T&&T.copy(m),p=M,v=A,y=C),M<o)return!0}}}}}),oe.releasePrimitive(a),oe.releasePrimitive(d),p===1/0?null:(r.point?r.point.copy(x):r.point=x.clone(),r.distance=p,r.faceIndex=v,n&&(n.point?n.point.copy(T):n.point=T.clone(),n.point.applyMatrix4(Di),x.applyMatrix4(Di),n.distance=x.sub(n.point).length(),n.faceIndex=y),r)}function rs(t,e,i){return t===null?null:(t.point.applyMatrix4(e.matrixWorld),t.distance=t.point.distanceTo(i.ray.origin),t.object=e,t)}var Bi=new Q,Ni=new kl,qn=new Yn,$n=new Ll,jn=new Yn,ss=["getX","getY","getZ"],Oi=class t extends Ti{static serialize(e,i={}){i={cloneBuffers:!0,...i};let r=e.geometry,n=e._roots,o=e._indirectBuffer,s=r.getIndex(),l={version:1,roots:null,index:null,indirectBuffer:null};return i.cloneBuffers?(l.roots=n.map(c=>c.slice()),l.index=s?s.array.slice():null,l.indirectBuffer=o?o.slice():null):(l.roots=n,l.index=s?s.array:null,l.indirectBuffer=o),l}static deserialize(e,i,r={}){r={setIndex:!0,indirect:!!e.indirectBuffer,...r};let{index:n,roots:o,indirectBuffer:s}=e;e.version||(console.warn("MeshBVH.deserialize: Serialization format has been changed and will be fixed up. It is recommended to regenerate any stored serialized data."),c(o));let l=new t(i,{...r,[Bt]:!0});if(l._roots=o,l._indirectBuffer=s||null,r.setIndex){let h=i.getIndex();if(h===null){let f=new zl(e.index,1,!1);i.setIndex(f)}else h.array!==n&&(h.array.set(n),h.needsUpdate=!0)}return l;function c(h){for(let f=0;f<h.length;f++){let u=h[f],a=new Uint32Array(u),d=new Uint16Array(u);for(let g=0,x=u.byteLength/32;g<x;g++){let m=8*g,T=2*m;k(T,d)||(a[m+6]=a[m+6]/8-g)}}}}get primitiveStride(){return 3}get resolveTriangleIndex(){return this.resolvePrimitiveIndex}constructor(e,i={}){i.maxLeafTris&&(console.warn('MeshBVH: "maxLeafTris" option has been deprecated. Use "targetLeafSize", instead.'),i={...i,targetLeafSize:i.maxLeafTris}),super(e,i)}shiftTriangleOffsets(e){return super.shiftPrimitiveOffsets(e)}writePrimitiveBounds(e,i,r){let n=this.geometry,o=this._indirectBuffer,s=n.attributes.position,l=n.index?n.index.array:null,h=(o?o[e]:e)*3,f=h+0,u=h+1,a=h+2;l&&(f=l[f],u=l[u],a=l[a]);for(let d=0;d<3;d++){let g=s[ss[d]](f),x=s[ss[d]](u),m=s[ss[d]](a),T=g;x<T&&(T=x),m<T&&(T=m);let p=g;x>p&&(p=x),m>p&&(p=m),i[r+d]=T,i[r+d+3]=p}return i}computePrimitiveBounds(e,i,r){let n=this.geometry,o=this._indirectBuffer,s=n.attributes.position,l=n.index?n.index.array:null,c=s.normalized;if(e<0||i+e-r.offset>r.length/6)throw new Error("MeshBVH: compute triangle bounds range is invalid.");let h=s.array,f=s.offset||0,u=3;s.isInterleavedBufferAttribute&&(u=s.data.stride);let a=["getX","getY","getZ"],d=r.offset;for(let g=e,x=e+i;g<x;g++){let T=(o?o[g]:g)*3,p=(g-d)*6,v=T+0,y=T+1,w=T+2;l&&(v=l[v],y=l[y],w=l[w]),c||(v=v*u+f,y=y*u+f,w=w*u+f);for(let I=0;I<3;I++){let S,C,R;c?(S=s[a[I]](v),C=s[a[I]](y),R=s[a[I]](w)):(S=h[v+I],C=h[y+I],R=h[w+I]);let A=S;C<A&&(A=C),R<A&&(A=R);let P=S;C>P&&(P=C),R>P&&(P=R);let _=(P-A)/2,M=I*2;r[p+M+0]=A+_,r[p+M+1]=_+(Math.abs(A)+_)*at}}return r}raycastObject3D(e,i,r=[]){let{material:n}=e;if(n===void 0)return;$n.copy(e.matrixWorld).invert(),Ni.copy(i.ray).applyMatrix4($n),jn.setFromMatrixScale(e.matrixWorld),qn.copy(Ni.direction).multiply(jn);let o=qn.length(),s=i.near/o,l=i.far/o;if(i.firstHitOnly===!0){let c=this.raycastFirst(Ni,n,s,l);c=rs(c,e,i),c&&r.push(c)}else{let c=this.raycast(Ni,n,s,l);for(let h=0,f=c.length;h<f;h++){let u=rs(c[h],e,i);u&&r.push(u)}}return r}refit(e=null){return(this.indirect?kn:Pn)(this,e)}raycast(e,i=Gn,r=0,n=1/0){let o=this._roots,s=[],l=this.indirect?Ln:En;for(let c=0,h=o.length;c<h;c++)l(this,c,i,e,s,r,n);return s}raycastFirst(e,i=Gn,r=0,n=1/0){let o=this._roots,s=null,l=this.indirect?Un:Bn;for(let c=0,h=o.length;c<h;c++){let f=l(this,c,i,e,r,n);f!=null&&(s==null||f.distance<s.distance)&&(s=f)}return s}intersectsGeometry(e,i){let r=!1,n=this._roots,o=this.indirect?Wn:On;for(let s=0,l=n.length;s<l&&(r=o(this,s,e,i),!r);s++);return r}shapecast(e){let i=oe.getPrimitive(),r=super.shapecast({...e,intersectsPrimitive:e.intersectsTriangle,scratchPrimitive:i,iterate:this.indirect?Dn:Rn});return oe.releasePrimitive(i),r}bvhcast(e,i,r){let{intersectsRanges:n,intersectsTriangles:o}=r,s=oe.getPrimitive(),l=this.geometry.index,c=this.geometry.attributes.position,h=this.indirect?g=>{let x=this.resolveTriangleIndex(g);Y(s,x*3,l,c)}:g=>{Y(s,g*3,l,c)},f=oe.getPrimitive(),u=e.geometry.index,a=e.geometry.attributes.position,d=e.indirect?g=>{let x=e.resolveTriangleIndex(g);Y(f,x*3,u,a)}:g=>{Y(f,g*3,u,a)};if(o){if(!(e instanceof t))throw new Error('MeshBVH: "intersectsTriangles" callback can only be used with another MeshBVH.');let g=(x,m,T,p,v,y,w,I)=>{for(let S=T,C=T+p;S<C;S++){d(S),f.a.applyMatrix4(i),f.b.applyMatrix4(i),f.c.applyMatrix4(i),f.needsUpdate=!0;for(let R=x,A=x+m;R<A;R++)if(h(R),s.needsUpdate=!0,o(s,f,R,S,v,y,w,I))return!0}return!1};if(n){let x=n;n=function(m,T,p,v,y,w,I,S){return x(m,T,p,v,y,w,I,S)?!0:g(m,T,p,v,y,w,I,S)}}else n=g}return super.bvhcast(e,i,{intersectsRanges:n})}intersectsBox(e,i){return Bi.set(e.min,e.max,i),Bi.needsUpdate=!0,this.shapecast({intersectsBounds:r=>Bi.intersectsBox(r),intersectsTriangle:r=>Bi.intersectsTriangle(r)})}intersectsSphere(e){return this.shapecast({intersectsBounds:i=>e.intersectsBox(i),intersectsTriangle:i=>i.intersectsSphere(e)})}closestPointToGeometry(e,i,r={},n={},o=0,s=1/0){return(this.indirect?Vn:zn)(this,e,i,r,n,o,s)}closestPointToPoint(e,i={},r=0,n=1/0){return yn(this,e,i,r,n)}};import{DataTexture as Jn,FloatType as Xl,UnsignedIntType as Ql,RGBAFormat as Kl,RGIntegerFormat as Zl,NearestFilter as Ui,BufferAttribute as Jl}from"./three.module.js";import{DataTexture as Ul,FloatType as zi,IntType as ns,UnsignedIntType as ki,ByteType as Xn,UnsignedByteType as Qn,ShortType as Hl,UnsignedShortType as Wl,RedFormat as Vl,RGFormat as Gl,RGBAFormat as os,RedIntegerFormat as ql,RGIntegerFormat as $l,RGBAIntegerFormat as as,NearestFilter as Kn}from"./three.module.js";function jl(t){switch(t){case 1:return"R";case 2:return"RG";case 3:return"RGBA";case 4:return"RGBA"}throw new Error}function Yl(t){switch(t){case 1:return Vl;case 2:return Gl;case 3:return os;case 4:return os}}function Zn(t){switch(t){case 1:return ql;case 2:return $l;case 3:return as;case 4:return as}}var Li=class extends Ul{constructor(){super(),this.minFilter=Kn,this.magFilter=Kn,this.generateMipmaps=!1,this.overrideItemSize=null,this._forcedType=null}updateFrom(e){let i=this.overrideItemSize,r=e.itemSize,n=e.count;if(i!==null){if(r*n%i!==0)throw new Error("VertexAttributeTexture: overrideItemSize must divide evenly into buffer length.");e.itemSize=i,e.count=n*r/i}let o=e.itemSize,s=e.count,l=e.normalized,c=e.array.constructor,h=c.BYTES_PER_ELEMENT,f=this._forcedType,u=o;if(f===null)switch(c){case Float32Array:f=zi;break;case Uint8Array:case Uint16Array:case Uint32Array:f=ki;break;case Int8Array:case Int16Array:case Int32Array:f=ns;break}let a,d,g,x,m=jl(o);switch(f){case zi:g=1,d=Yl(o),l&&h===1?(x=c,m+="8",c===Uint8Array?a=Qn:(a=Xn,m+="_SNORM")):(x=Float32Array,m+="32F",a=zi);break;case ns:m+=h*8+"I",g=l?Math.pow(2,c.BYTES_PER_ELEMENT*8-1):1,d=Zn(o),h===1?(x=Int8Array,a=Xn):h===2?(x=Int16Array,a=Hl):(x=Int32Array,a=ns);break;case ki:m+=h*8+"UI",g=l?Math.pow(2,c.BYTES_PER_ELEMENT*8-1):1,d=Zn(o),h===1?(x=Uint8Array,a=Qn):h===2?(x=Uint16Array,a=Wl):(x=Uint32Array,a=ki);break}u===3&&(d===os||d===as)&&(u=4);let T=Math.ceil(Math.sqrt(s))||1,p=u*T*T,v=new x(p),y=e.normalized;e.normalized=!1;for(let w=0;w<s;w++){let I=u*w;v[I]=e.getX(w)/g,o>=2&&(v[I+1]=e.getY(w)/g),o>=3&&(v[I+2]=e.getZ(w)/g,u===4&&(v[I+3]=1)),o>=4&&(v[I+3]=e.getW(w)/g)}e.normalized=y,this.internalFormat=m,this.format=d,this.type=a,this.image.width=T,this.image.height=T,this.image.data=v,this.needsUpdate=!0,this.dispose(),e.itemSize=r,e.count=n}},Tt=class extends Li{constructor(){super(),this._forcedType=ki}};var wt=class extends Li{constructor(){super(),this._forcedType=zi}};var Hi=class{constructor(){this.index=new Tt,this.position=new wt,this.bvhBounds=new Jn,this.bvhContents=new Jn,this._cachedIndexAttr=null,this.index.overrideItemSize=3}updateFrom(e){let{geometry:i}=e;if(tc(e,this.bvhBounds,this.bvhContents),this.position.updateFrom(i.attributes.position),e.indirect){let r=e._indirectBuffer;if(this._cachedIndexAttr===null||this._cachedIndexAttr.count!==r.length)if(i.index)this._cachedIndexAttr=i.index.clone();else{let n=qr(kt(i));this._cachedIndexAttr=new Jl(n,1,!1)}ec(i,r,this._cachedIndexAttr),this.index.updateFrom(this._cachedIndexAttr)}else this.index.updateFrom(i.index)}dispose(){let{index:e,position:i,bvhBounds:r,bvhContents:n}=this;e&&e.dispose(),i&&i.dispose(),r&&r.dispose(),n&&n.dispose()}};function ec(t,e,i){let r=i.array,n=t.index?t.index.array:null;for(let o=0,s=e.length;o<s;o++){let l=3*o,c=3*e[o];for(let h=0;h<3;h++)r[l+h]=n?n[c+h]:c+h}}function tc(t,e,i){let r=t._roots;if(r.length!==1)throw new Error("MeshBVHUniformStruct: Multi-root BVHs not supported.");let n=r[0],o=new Uint16Array(n),s=new Uint32Array(n),l=new Float32Array(n),c=n.byteLength/32,h=2*Math.ceil(Math.sqrt(c/2)),f=new Float32Array(4*h*h),u=Math.ceil(Math.sqrt(c)),a=new Uint32Array(2*u*u);for(let d=0;d<c;d++){let g=d*32/4,x=g*2,m=g;for(let T=0;T<3;T++)f[8*d+0+T]=l[m+0+T],f[8*d+4+T]=l[m+3+T];if(k(x,o)){let T=q(x,o),p=H(g,s),v=-65536|T;a[d*2+0]=v,a[d*2+1]=p}else{let T=s[g+6],p=De(g,s);a[d*2+0]=p,a[d*2+1]=T}}e.image.data=f,e.image.width=h,e.image.height=h,e.format=Kl,e.type=Xl,e.internalFormat="RGBA32F",e.minFilter=Ui,e.magFilter=Ui,e.generateMipmaps=!1,e.needsUpdate=!0,e.dispose(),i.image.data=a,i.image.width=u,i.image.height=u,i.format=Zl,i.type=Ql,i.internalFormat="RG32UI",i.minFilter=Ui,i.magFilter=Ui,i.generateMipmaps=!1,i.needsUpdate=!0,i.dispose()}var $e={};ja($e,{bvh_distance_functions:()=>eo,bvh_ray_functions:()=>cs,bvh_struct_definitions:()=>to,common_functions:()=>ls});var ls=`

// A stack of uint32 indices can can store the indices for
// a perfectly balanced tree with a depth up to 31. Lower stack
// depth gets higher performance.
//
// However not all trees are balanced. Best value to set this to
// is the trees max depth.
#ifndef BVH_STACK_DEPTH
#define BVH_STACK_DEPTH 60
#endif

#ifndef INFINITY
#define INFINITY 1e20
#endif

// Utilities
uvec4 uTexelFetch1D( usampler2D tex, uint index ) {

	uint width = uint( textureSize( tex, 0 ).x );
	uvec2 uv;
	uv.x = index % width;
	uv.y = index / width;

	return texelFetch( tex, ivec2( uv ), 0 );

}

ivec4 iTexelFetch1D( isampler2D tex, uint index ) {

	uint width = uint( textureSize( tex, 0 ).x );
	uvec2 uv;
	uv.x = index % width;
	uv.y = index / width;

	return texelFetch( tex, ivec2( uv ), 0 );

}

vec4 texelFetch1D( sampler2D tex, uint index ) {

	uint width = uint( textureSize( tex, 0 ).x );
	uvec2 uv;
	uv.x = index % width;
	uv.y = index / width;

	return texelFetch( tex, ivec2( uv ), 0 );

}

vec4 textureSampleBarycoord( sampler2D tex, vec3 barycoord, uvec3 faceIndices ) {

	return
		barycoord.x * texelFetch1D( tex, faceIndices.x ) +
		barycoord.y * texelFetch1D( tex, faceIndices.y ) +
		barycoord.z * texelFetch1D( tex, faceIndices.z );

}

void ndcToCameraRay(
	vec2 coord, mat4 cameraWorld, mat4 invProjectionMatrix,
	out vec3 rayOrigin, out vec3 rayDirection
) {

	// get camera look direction and near plane for camera clipping
	vec4 lookDirection = cameraWorld * vec4( 0.0, 0.0, - 1.0, 0.0 );
	vec4 nearVector = invProjectionMatrix * vec4( 0.0, 0.0, - 1.0, 1.0 );
	float near = abs( nearVector.z / nearVector.w );

	// get the camera direction and position from camera matrices
	vec4 origin = cameraWorld * vec4( 0.0, 0.0, 0.0, 1.0 );
	vec4 direction = invProjectionMatrix * vec4( coord, 0.5, 1.0 );
	direction /= direction.w;
	direction = cameraWorld * direction - origin;

	// slide the origin along the ray until it sits at the near clip plane position
	origin.xyz += direction.xyz * near / dot( direction, lookDirection );

	rayOrigin = origin.xyz;
	rayDirection = direction.xyz;

}
`;var eo=`

float dot2( vec3 v ) {

	return dot( v, v );

}

// implementation from https://www.shadertoy.com/view/ttfGWl, though method 2 has been removed
// and is now available at this fork: https://www.shadertoy.com/view/WlB3zW
vec3 closestPointToTriangle( vec3 p, vec3 v0, vec3 v1, vec3 v2, out vec3 barycoord ) {

    vec3 v10 = v1 - v0;
    vec3 v21 = v2 - v1;
    vec3 v02 = v0 - v2;

	vec3 p0 = p - v0;
	vec3 p1 = p - v1;
	vec3 p2 = p - v2;

    vec3 nor = cross( v10, v02 );

    // method 2, in barycentric space
    vec3  q = cross( nor, p0 );
    float d = 1.0 / dot2( nor );
    float u = d * dot( q, v02 );
    float v = d * dot( q, v10 );
    float w = 1.0 - u - v;

	if( u < 0.0 ) {

		w = clamp( dot( p2, v02 ) / dot2( v02 ), 0.0, 1.0 );
		u = 0.0;
		v = 1.0 - w;

	} else if( v < 0.0 ) {

		u = clamp( dot( p0, v10 ) / dot2( v10 ), 0.0, 1.0 );
		v = 0.0;
		w = 1.0 - u;

	} else if( w < 0.0 ) {

		v = clamp( dot( p1, v21 ) / dot2( v21 ), 0.0, 1.0 );
		w = 0.0;
		u = 1.0 - v;

	}

	// output the barycoord in v0, v1, v2 weight order
	barycoord = vec3( w, u, v );
    return u * v1 + v * v2 + w * v0;

}

float distanceToTriangles(
	// geometry info and triangle range
	sampler2D positionAttr, usampler2D indexAttr, uint offset, uint count,

	// point and cut off range
	vec3 point, float closestDistanceSquared,

	// outputs
	inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord, inout float side, inout vec3 outPoint
) {

	bool found = false;
	vec3 localBarycoord;
	for ( uint i = offset, l = offset + count; i < l; i ++ ) {

		uvec3 indices = uTexelFetch1D( indexAttr, i ).xyz;
		vec3 a = texelFetch1D( positionAttr, indices.x ).rgb;
		vec3 b = texelFetch1D( positionAttr, indices.y ).rgb;
		vec3 c = texelFetch1D( positionAttr, indices.z ).rgb;

		// get the closest point and barycoord
		vec3 closestPoint = closestPointToTriangle( point, a, b, c, localBarycoord );
		vec3 delta = point - closestPoint;
		float sqDist = dot2( delta );
		if ( sqDist < closestDistanceSquared ) {

			// set the output results
			closestDistanceSquared = sqDist;
			faceIndices = uvec4( indices.xyz, i );
			faceNormal = normalize( cross( a - b, b - c ) );
			barycoord = localBarycoord;
			outPoint = closestPoint;
			side = sign( dot( faceNormal, delta ) );

		}

	}

	return closestDistanceSquared;

}

float distanceSqToBounds( vec3 point, vec3 boundsMin, vec3 boundsMax ) {

	vec3 clampedPoint = clamp( point, boundsMin, boundsMax );
	vec3 delta = point - clampedPoint;
	return dot( delta, delta );

}

float distanceSqToBVHNodeBoundsPoint( vec3 point, sampler2D bvhBounds, uint currNodeIndex ) {

	uint cni2 = currNodeIndex * 2u;
	vec3 boundsMin = texelFetch1D( bvhBounds, cni2 ).xyz;
	vec3 boundsMax = texelFetch1D( bvhBounds, cni2 + 1u ).xyz;
	return distanceSqToBounds( point, boundsMin, boundsMax );

}

// use a macro to hide the fact that we need to expand the struct into separate fields
#define	bvhClosestPointToPoint(		bvh,		point, maxDistance, faceIndices, faceNormal, barycoord, side, outPoint	)	_bvhClosestPointToPoint(		bvh.position, bvh.index, bvh.bvhBounds, bvh.bvhContents,		point, maxDistance, faceIndices, faceNormal, barycoord, side, outPoint	)

float _bvhClosestPointToPoint(
	// bvh info
	sampler2D bvh_position, usampler2D bvh_index, sampler2D bvh_bvhBounds, usampler2D bvh_bvhContents,

	// point to check
	vec3 point, float maxDistance,

	// output variables
	inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord,
	inout float side, inout vec3 outPoint
 ) {

	// stack needs to be twice as long as the deepest tree we expect because
	// we push both the left and right child onto the stack every traversal
	int pointer = 0;
	uint stack[ BVH_STACK_DEPTH ];
	stack[ 0 ] = 0u;

	float closestDistanceSquared = maxDistance * maxDistance;
	bool found = false;
	while ( pointer > - 1 && pointer < BVH_STACK_DEPTH ) {

		uint currNodeIndex = stack[ pointer ];
		pointer --;

		// check if we intersect the current bounds
		float boundsHitDistance = distanceSqToBVHNodeBoundsPoint( point, bvh_bvhBounds, currNodeIndex );
		if ( boundsHitDistance > closestDistanceSquared ) {

			continue;

		}

		uvec2 boundsInfo = uTexelFetch1D( bvh_bvhContents, currNodeIndex ).xy;
		bool isLeaf = bool( boundsInfo.x & 0xffff0000u );
		if ( isLeaf ) {

			uint count = boundsInfo.x & 0x0000ffffu;
			uint offset = boundsInfo.y;
			closestDistanceSquared = distanceToTriangles(
				bvh_position, bvh_index, offset, count, point, closestDistanceSquared,

				// outputs
				faceIndices, faceNormal, barycoord, side, outPoint
			);

		} else {

			uint leftIndex = currNodeIndex + 1u;
			uint splitAxis = boundsInfo.x & 0x0000ffffu;
			uint rightIndex = currNodeIndex + boundsInfo.y;
			bool leftToRight = distanceSqToBVHNodeBoundsPoint( point, bvh_bvhBounds, leftIndex ) < distanceSqToBVHNodeBoundsPoint( point, bvh_bvhBounds, rightIndex );//rayDirection[ splitAxis ] >= 0.0;
			uint c1 = leftToRight ? leftIndex : rightIndex;
			uint c2 = leftToRight ? rightIndex : leftIndex;

			// set c2 in the stack so we traverse it later. We need to keep track of a pointer in
			// the stack while we traverse. The second pointer added is the one that will be
			// traversed first
			pointer ++;
			stack[ pointer ] = c2;
			pointer ++;
			stack[ pointer ] = c1;

		}

	}

	return sqrt( closestDistanceSquared );

}
`;var cs=`

#ifndef TRI_INTERSECT_EPSILON
#define TRI_INTERSECT_EPSILON 1e-5
#endif

// Raycasting
bool intersectsBounds( vec3 rayOrigin, vec3 rayDirection, vec3 boundsMin, vec3 boundsMax, out float dist ) {

	// https://www.reddit.com/r/opengl/comments/8ntzz5/fast_glsl_ray_box_intersection/
	// https://tavianator.com/2011/ray_box.html
	vec3 invDir = 1.0 / rayDirection;

	// find intersection distances for each plane
	vec3 tMinPlane = invDir * ( boundsMin - rayOrigin );
	vec3 tMaxPlane = invDir * ( boundsMax - rayOrigin );

	// get the min and max distances from each intersection
	vec3 tMinHit = min( tMaxPlane, tMinPlane );
	vec3 tMaxHit = max( tMaxPlane, tMinPlane );

	// get the furthest hit distance
	vec2 t = max( tMinHit.xx, tMinHit.yz );
	float t0 = max( t.x, t.y );

	// get the minimum hit distance
	t = min( tMaxHit.xx, tMaxHit.yz );
	float t1 = min( t.x, t.y );

	// set distance to 0.0 if the ray starts inside the box
	dist = max( t0, 0.0 );

	return t1 >= dist;

}

bool intersectsTriangle(
	vec3 rayOrigin, vec3 rayDirection, vec3 a, vec3 b, vec3 c,
	out vec3 barycoord, out vec3 norm, out float dist, out float side
) {

	// https://stackoverflow.com/questions/42740765/intersection-between-line-and-triangle-in-3d
	vec3 edge1 = b - a;
	vec3 edge2 = c - a;
	norm = cross( edge1, edge2 );

	float det = - dot( rayDirection, norm );
	float invdet = 1.0 / det;

	vec3 AO = rayOrigin - a;
	vec3 DAO = cross( AO, rayDirection );

	vec4 uvt;
	uvt.x = dot( edge2, DAO ) * invdet;
	uvt.y = - dot( edge1, DAO ) * invdet;
	uvt.z = dot( AO, norm ) * invdet;
	uvt.w = 1.0 - uvt.x - uvt.y;

	// set the hit information
	barycoord = uvt.wxy; // arranged in A, B, C order
	dist = uvt.z;
	side = sign( det );
	norm = side * normalize( norm );

	// add an epsilon to avoid misses between triangles
	uvt += vec4( TRI_INTERSECT_EPSILON );

	return all( greaterThanEqual( uvt, vec4( 0.0 ) ) );

}

bool intersectTriangles(
	// geometry info and triangle range
	sampler2D positionAttr, usampler2D indexAttr, uint offset, uint count,

	// ray
	vec3 rayOrigin, vec3 rayDirection,

	// outputs
	inout float minDistance, inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord,
	inout float side, inout float dist
) {

	bool found = false;
	vec3 localBarycoord, localNormal;
	float localDist, localSide;
	for ( uint i = offset, l = offset + count; i < l; i ++ ) {

		uvec3 indices = uTexelFetch1D( indexAttr, i ).xyz;
		vec3 a = texelFetch1D( positionAttr, indices.x ).rgb;
		vec3 b = texelFetch1D( positionAttr, indices.y ).rgb;
		vec3 c = texelFetch1D( positionAttr, indices.z ).rgb;

		if (
			intersectsTriangle( rayOrigin, rayDirection, a, b, c, localBarycoord, localNormal, localDist, localSide )
			&& localDist < minDistance
		) {

			found = true;
			minDistance = localDist;

			faceIndices = uvec4( indices.xyz, i );
			faceNormal = localNormal;

			side = localSide;
			barycoord = localBarycoord;
			dist = localDist;

		}

	}

	return found;

}

bool intersectsBVHNodeBounds( vec3 rayOrigin, vec3 rayDirection, sampler2D bvhBounds, uint currNodeIndex, out float dist ) {

	uint cni2 = currNodeIndex * 2u;
	vec3 boundsMin = texelFetch1D( bvhBounds, cni2 ).xyz;
	vec3 boundsMax = texelFetch1D( bvhBounds, cni2 + 1u ).xyz;
	return intersectsBounds( rayOrigin, rayDirection, boundsMin, boundsMax, dist );

}

// use a macro to hide the fact that we need to expand the struct into separate fields
#define	bvhIntersectFirstHit(		bvh,		rayOrigin, rayDirection, faceIndices, faceNormal, barycoord, side, dist	)	_bvhIntersectFirstHit(		bvh.position, bvh.index, bvh.bvhBounds, bvh.bvhContents,		rayOrigin, rayDirection, faceIndices, faceNormal, barycoord, side, dist	)

bool _bvhIntersectFirstHit(
	// bvh info
	sampler2D bvh_position, usampler2D bvh_index, sampler2D bvh_bvhBounds, usampler2D bvh_bvhContents,

	// ray
	vec3 rayOrigin, vec3 rayDirection,

	// output variables split into separate variables due to output precision
	inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord,
	inout float side, inout float dist
) {

	// stack needs to be twice as long as the deepest tree we expect because
	// we push both the left and right child onto the stack every traversal
	int pointer = 0;
	uint stack[ BVH_STACK_DEPTH ];
	stack[ 0 ] = 0u;

	float triangleDistance = INFINITY;
	bool found = false;
	while ( pointer > - 1 && pointer < BVH_STACK_DEPTH ) {

		uint currNodeIndex = stack[ pointer ];
		pointer --;

		// check if we intersect the current bounds
		float boundsHitDistance;
		if (
			! intersectsBVHNodeBounds( rayOrigin, rayDirection, bvh_bvhBounds, currNodeIndex, boundsHitDistance )
			|| boundsHitDistance > triangleDistance
		) {

			continue;

		}

		uvec2 boundsInfo = uTexelFetch1D( bvh_bvhContents, currNodeIndex ).xy;
		bool isLeaf = bool( boundsInfo.x & 0xffff0000u );

		if ( isLeaf ) {

			uint count = boundsInfo.x & 0x0000ffffu;
			uint offset = boundsInfo.y;

			found = intersectTriangles(
				bvh_position, bvh_index, offset, count,
				rayOrigin, rayDirection, triangleDistance,
				faceIndices, faceNormal, barycoord, side, dist
			) || found;

		} else {

			uint leftIndex = currNodeIndex + 1u;
			uint splitAxis = boundsInfo.x & 0x0000ffffu;
			uint rightIndex = currNodeIndex + boundsInfo.y;

			bool leftToRight = rayDirection[ splitAxis ] >= 0.0;
			uint c1 = leftToRight ? leftIndex : rightIndex;
			uint c2 = leftToRight ? rightIndex : leftIndex;

			// set c2 in the stack so we traverse it later. We need to keep track of a pointer in
			// the stack while we traverse. The second pointer added is the one that will be
			// traversed first
			pointer ++;
			stack[ pointer ] = c2;

			pointer ++;
			stack[ pointer ] = c1;

		}

	}

	return found;

}
`;var to=`
struct BVH {

	usampler2D index;
	sampler2D position;

	sampler2D bvhBounds;
	usampler2D bvhContents;

};
`;var Fp=`
	${ls}
	${cs}
`;import{BufferAttribute as go,BufferGeometry as po,Mesh as pc,MeshBasicMaterial as gc}from"./three.module.js";import{BufferAttribute as rc,BufferGeometry as sc}from"./three.module.js";import{BufferAttribute as ic}from"./three.module.js";function Wi(t,e,i=0){if(t.isInterleavedBufferAttribute){let r=t.itemSize;for(let n=0,o=t.count;n<o;n++){let s=n+i;e.setX(s,t.getX(n)),r>=2&&e.setY(s,t.getY(n)),r>=3&&e.setZ(s,t.getZ(n)),r>=4&&e.setW(s,t.getW(n))}}else{let r=e.array,n=r.constructor,o=r.BYTES_PER_ELEMENT*t.itemSize*i;new n(r.buffer,o,t.array.length).set(t.array)}}function je(t,e=null){let i=t.array.constructor,r=t.normalized,n=t.itemSize,o=e===null?t.count:e;return new ic(new i(n*o),n,r)}function Le(t,e){if(!t&&!e)return!0;if(!!t!=!!e)return!1;let i=t.count===e.count,r=t.normalized===e.normalized,n=t.array.constructor===e.array.constructor,o=t.itemSize===e.itemSize;return!(!i||!r||!n||!o)}function nc(t){let e=t[0].index!==null,i=new Set(Object.keys(t[0].attributes));if(!t[0].getAttribute("position"))throw new Error("StaticGeometryGenerator: position attribute is required.");for(let r=0;r<t.length;++r){let n=t[r],o=0;if(e!==(n.index!==null))throw new Error("StaticGeometryGenerator: All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.");for(let s in n.attributes){if(!i.has(s))throw new Error('StaticGeometryGenerator: All geometries must have compatible attributes; make sure "'+s+'" attribute exists among all geometries, or in none of them.');o++}if(o!==i.size)throw new Error("StaticGeometryGenerator: All geometries must have the same number of attributes.")}}function oc(t){let e=0;for(let i=0,r=t.length;i<r;i++)e+=t[i].getIndex().count;return e}function ac(t){let e=0;for(let i=0,r=t.length;i<r;i++)e+=t[i].getAttribute("position").count;return e}function lc(t,e,i){t.index&&t.index.count!==e&&t.setIndex(null);let r=t.attributes;for(let n in r)r[n].count!==i&&t.deleteAttribute(n)}function io(t,e={},i=new sc){let{useGroups:r=!1,forceUpdate:n=!1,skipAssigningAttributes:o=[],overwriteIndex:s=!0}=e;nc(t);let l=t[0].index!==null,c=l?oc(t):-1,h=ac(t);if(lc(i,c,h),r){let u=0;for(let a=0,d=t.length;a<d;a++){let g=t[a],x;l?x=g.getIndex().count:x=g.getAttribute("position").count,i.addGroup(u,x,a),u+=x}}if(l){let u=!1;if(i.index||(i.setIndex(new rc(new Uint32Array(c),1,!1)),u=!0),u||s){let a=0,d=0,g=i.getIndex();for(let x=0,m=t.length;x<m;x++){let T=t[x],p=T.getIndex();if(!(!n&&!u&&o[x]))for(let y=0;y<p.count;++y)g.setX(a+y,p.getX(y)+d);a+=p.count,d+=T.getAttribute("position").count}}}let f=Object.keys(t[0].attributes);for(let u=0,a=f.length;u<a;u++){let d=!1,g=f[u];if(!i.getAttribute(g)){let T=t[0].getAttribute(g);i.setAttribute(g,je(T,h)),d=!0}let x=0,m=i.getAttribute(g);for(let T=0,p=t.length;T<p;T++){let v=t[T],y=!n&&!d&&o[T],w=v.getAttribute(g);if(!y)if(g==="color"&&m.itemSize!==w.itemSize)for(let I=x,S=w.count;I<S;I++)w.setXYZW(I,m.getX(I),m.getY(I),m.getZ(I),1);else Wi(w,m,x);x+=w.count}}}import{BufferAttribute as Yt}from"./three.module.js";function ro(t,e,i){let r=t.index,o=t.attributes.position.count,s=r?r.count:o,l=t.groups;l.length===0&&(l=[{count:s,start:0,materialIndex:0}]);let c=t.getAttribute("materialIndex");if(!c||c.count!==o){let f;i.length<=255?f=new Uint8Array(o):f=new Uint16Array(o),c=new Yt(f,1,!1),t.deleteAttribute("materialIndex"),t.setAttribute("materialIndex",c)}let h=c.array;for(let f=0;f<l.length;f++){let u=l[f],a=u.start,d=u.count,g=Math.min(d,s-a),x=Array.isArray(e)?e[u.materialIndex]:e,m=i.indexOf(x);for(let T=0;T<g;T++){let p=a+T;r&&(p=r.getX(p)),h[p]=m}}}function so(t,e){if(!t.index){let i=t.attributes.position.count,r=new Array(i);for(let n=0;n<i;n++)r[n]=n;t.setIndex(r)}if(!t.attributes.normal&&e&&e.includes("normal")&&t.computeVertexNormals(),!t.attributes.uv&&e&&e.includes("uv")){let i=t.attributes.position.count;t.setAttribute("uv",new Yt(new Float32Array(i*2),2,!1))}if(!t.attributes.uv2&&e&&e.includes("uv2")){let i=t.attributes.position.count;t.setAttribute("uv2",new Yt(new Float32Array(i*2),2,!1))}if(!t.attributes.tangent&&e&&e.includes("tangent"))if(t.attributes.uv&&t.attributes.normal)t.computeTangents();else{let i=t.attributes.position.count;t.setAttribute("tangent",new Yt(new Float32Array(i*4),4,!1))}if(!t.attributes.color&&e&&e.includes("color")){let i=t.attributes.position.count,r=new Float32Array(i*4);r.fill(1),t.setAttribute("color",new Yt(r,4))}}import{BufferGeometry as dc}from"./three.module.js";import{Matrix4 as cc}from"./three.module.js";function St(t){let e=0;if(t.byteLength!==0){let i=new Uint8Array(t);for(let r=0;r<t.byteLength;r++){let n=i[r];e=(e<<5)-e+n,e|=0}}return e}function no(t){let e=t.uuid,i=Object.values(t.attributes);t.index&&(i.push(t.index),e+=`index|${t.index.version}`);let r=Object.keys(i).sort();for(let n of r){let o=i[n];e+=`${n}_${o.version}|`}return e}function oo(t){let e=t.skeleton;return e?(e.boneTexture||e.computeBoneTexture(),`${St(e.boneTexture.image.data.buffer)}_${e.boneTexture.uuid}`):null}var Vi=class{constructor(e=null){this.matrixWorld=new cc,this.geometryHash=null,this.skeletonHash=null,this.primitiveCount=-1,e!==null&&this.updateFrom(e)}updateFrom(e){let i=e.geometry,r=(i.index?i.index.count:i.attributes.position.count)/3;this.matrixWorld.copy(e.matrixWorld),this.geometryHash=no(i),this.primitiveCount=r,this.skeletonHash=oo(e)}didChange(e){let i=e.geometry,r=(i.index?i.index.count:i.attributes.position.count)/3;return!(this.matrixWorld.equals(e.matrixWorld)&&this.geometryHash===no(i)&&this.skeletonHash===oo(e)&&this.primitiveCount===r)}};import{BufferGeometry as uc,Matrix3 as fc,Matrix4 as ho,Vector3 as Xt,Vector4 as hs}from"./three.module.js";var Ye=new Xt,Xe=new Xt,Qe=new Xt,ao=new hs,Gi=new Xt,us=new Xt,lo=new hs,co=new hs,qi=new ho,uo=new ho;function fo(t,e,i){let r=t.skeleton,n=t.geometry,o=r.bones,s=r.boneInverses;lo.fromBufferAttribute(n.attributes.skinIndex,e),co.fromBufferAttribute(n.attributes.skinWeight,e),qi.elements.fill(0);for(let l=0;l<4;l++){let c=co.getComponent(l);if(c!==0){let h=lo.getComponent(l);uo.multiplyMatrices(o[h].matrixWorld,s[h]),hc(qi,uo,c)}}return qi.multiply(t.bindMatrix).premultiply(t.bindMatrixInverse),i.transformDirection(qi),i}function fs(t,e,i,r,n){Gi.set(0,0,0);for(let o=0,s=t.length;o<s;o++){let l=e[o],c=t[o];l!==0&&(us.fromBufferAttribute(c,r),i?Gi.addScaledVector(us,l):Gi.addScaledVector(us.sub(n),l))}n.add(Gi)}function hc(t,e,i){let r=t.elements,n=e.elements;for(let o=0,s=n.length;o<s;o++)r[o]+=n[o]*i}function mc(t){let{index:e,attributes:i}=t;if(e)for(let r=0,n=e.count;r<n;r+=3){let o=e.getX(r),s=e.getX(r+2);e.setX(r,s),e.setX(r+2,o)}else for(let r in i){let n=i[r],o=n.itemSize;for(let s=0,l=n.count;s<l;s+=3)for(let c=0;c<o;c++){let h=n.getComponent(s,c),f=n.getComponent(s+2,c);n.setComponent(s,c,f),n.setComponent(s+2,c,h)}}return t}function mo(t,e={},i=new uc){e={applyWorldTransforms:!0,attributes:[],...e};let r=t.geometry,n=e.applyWorldTransforms,o=e.attributes.includes("normal"),s=e.attributes.includes("tangent"),l=r.attributes,c=i.attributes;for(let p in i.attributes)(!e.attributes.includes(p)||!(p in r.attributes))&&i.deleteAttribute(p);!i.index&&r.index&&(i.index=r.index.clone()),c.position||i.setAttribute("position",je(l.position)),o&&!c.normal&&l.normal&&i.setAttribute("normal",je(l.normal)),s&&!c.tangent&&l.tangent&&i.setAttribute("tangent",je(l.tangent)),Le(r.index,i.index),Le(l.position,c.position),o&&Le(l.normal,c.normal),s&&Le(l.tangent,c.tangent);let h=l.position,f=o?l.normal:null,u=s?l.tangent:null,a=r.morphAttributes.position,d=r.morphAttributes.normal,g=r.morphAttributes.tangent,x=r.morphTargetsRelative,m=t.morphTargetInfluences,T=new fc;T.getNormalMatrix(t.matrixWorld),r.index&&i.index.array.set(r.index.array);for(let p=0,v=l.position.count;p<v;p++)Ye.fromBufferAttribute(h,p),f&&Xe.fromBufferAttribute(f,p),u&&(ao.fromBufferAttribute(u,p),Qe.fromBufferAttribute(u,p)),m&&(a&&fs(a,m,x,p,Ye),d&&fs(d,m,x,p,Xe),g&&fs(g,m,x,p,Qe)),t.isSkinnedMesh&&(t.applyBoneTransform(p,Ye),f&&fo(t,p,Xe),u&&fo(t,p,Qe)),n&&Ye.applyMatrix4(t.matrixWorld),c.position.setXYZ(p,Ye.x,Ye.y,Ye.z),f&&(n&&Xe.applyNormalMatrix(T),c.normal.setXYZ(p,Xe.x,Xe.y,Xe.z)),u&&(n&&Qe.transformDirection(t.matrixWorld),c.tangent.setXYZW(p,Qe.x,Qe.y,Qe.z,ao.w));for(let p in e.attributes){let v=e.attributes[p];v==="position"||v==="tangent"||v==="normal"||!(v in l)||(c[v]||i.setAttribute(v,je(l[v])),Le(l[v],c[v]),Wi(l[v],c[v]))}return t.matrixWorld.determinant()<0&&mc(i),i}var $i=class extends dc{constructor(){super(),this.version=0,this.hash=null,this._diff=new Vi}isCompatible(e,i){let r=e.geometry;for(let n=0;n<i.length;n++){let o=i[n],s=r.attributes[o],l=this.attributes[o];if(s&&!Le(s,l))return!1}return!0}updateFrom(e,i){let r=this._diff;return r.didChange(e)?(mo(e,i,this),r.updateFrom(e),this.version++,this.hash=`${this.uuid}_${this.version}`,!0):!1}};var Yi=0,ms=1,ds=2;function vc(t,e){for(let i=0,r=t.length;i<r;i++)t[i].traverseVisible(o=>{o.isMesh&&e(o)})}function xc(t){let e=[];for(let i=0,r=t.length;i<r;i++){let n=t[i];Array.isArray(n.material)?e.push(...n.material):e.push(n.material)}return e}function yc(t,e,i){if(t.length===0){e.setIndex(null);let r=e.attributes;for(let n in r)e.deleteAttribute(n);for(let n in i.attributes)e.setAttribute(i.attributes[n],new go(new Float32Array(0),4,!1))}else io(t,i,e);for(let r in e.attributes)e.attributes[r].needsUpdate=!0}var ji=class{constructor(e){this.objects=null,this.useGroups=!0,this.applyWorldTransforms=!0,this.generateMissingAttributes=!0,this.overwriteIndex=!0,this.attributes=["position","normal","color","tangent","uv","uv2"],this._intermediateGeometry=new Map,this._geometryMergeSets=new WeakMap,this._mergeOrder=[],this._dummyMesh=null,this.setObjects(e||[])}_getDummyMesh(){if(!this._dummyMesh){let e=new gc,i=new po;i.setAttribute("position",new go(new Float32Array(9),3)),this._dummyMesh=new pc(i,e)}return this._dummyMesh}_getMeshes(){let e=[];return vc(this.objects,i=>{e.push(i)}),e.sort((i,r)=>i.uuid>r.uuid?1:i.uuid<r.uuid?-1:0),e.length===0&&e.push(this._getDummyMesh()),e}_updateIntermediateGeometries(){let{_intermediateGeometry:e}=this,i=this._getMeshes(),r=new Set(e.keys()),n={attributes:this.attributes,applyWorldTransforms:this.applyWorldTransforms};for(let o=0,s=i.length;o<s;o++){let l=i[o],c=l.uuid;r.delete(c);let h=e.get(c);(!h||!h.isCompatible(l,this.attributes))&&(h&&h.dispose(),h=new $i,e.set(c,h)),h.updateFrom(l,n)&&this.generateMissingAttributes&&so(h,this.attributes)}r.forEach(o=>{e.delete(o)})}setObjects(e){Array.isArray(e)?this.objects=[...e]:this.objects=[e]}generate(e=new po){let{useGroups:i,overwriteIndex:r,_intermediateGeometry:n,_geometryMergeSets:o}=this,s=this._getMeshes(),l=[],c=[],h=o.get(e)||[];this._updateIntermediateGeometries();let f=!1;s.length!==h.length&&(f=!0);for(let a=0,d=s.length;a<d;a++){let g=s[a],x=n.get(g.uuid);c.push(x);let m=h[a];!m||m.uuid!==x.uuid?(l.push(!1),f=!0):m.version!==x.version?l.push(!1):l.push(!0)}yc(c,e,{useGroups:i,forceUpdate:f,skipAssigningAttributes:l,overwriteIndex:r}),f&&e.dispose(),o.set(e,c.map(a=>({version:a.version,uuid:a.uuid})));let u=Yi;return f?u=ds:l.includes(!1)&&(u=ms),{changeType:u,materials:xc(s),geometry:e}}};function Tc(t){let e=new Set;for(let i=0,r=t.length;i<r;i++){let n=t[i];for(let o in n){let s=n[o];s&&s.isTexture&&e.add(s)}}return Array.from(e)}function wc(t){let e=[],i=new Set;for(let n=0,o=t.length;n<o;n++)t[n].traverse(s=>{s.visible&&(s.isRectAreaLight||s.isSpotLight||s.isPointLight||s.isDirectionalLight)&&(e.push(s),s.iesMap&&i.add(s.iesMap))});let r=Array.from(i).sort((n,o)=>n.uuid<o.uuid?1:n.uuid>o.uuid?-1:0);return{lights:e,iesTextures:r}}var Xi=class{get initialized(){return!!this.bvh}constructor(e){this.bvhOptions={},this.attributes=["position","normal","tangent","color","uv","uv2"],this.generateBVH=!0,this.bvh=null,this.geometry=new bc,this.staticGeometryGenerator=new ji(e),this._bvhWorker=null,this._pendingGenerate=null,this._buildAsync=!1,this._materialUuids=null}setObjects(e){this.staticGeometryGenerator.setObjects(e)}setBVHWorker(e){this._bvhWorker=e}async generateAsync(e=null){if(!this._bvhWorker)throw new Error('PathTracingSceneGenerator: "setBVHWorker" must be called before "generateAsync" can be called.');if(this.bvh instanceof Promise)return this._pendingGenerate||(this._pendingGenerate=new Promise(async()=>(await this.bvh,this._pendingGenerate=null,this.generateAsync(e)))),this._pendingGenerate;{this._buildAsync=!0;let i=this.generate(e);return this._buildAsync=!1,i.bvh=this.bvh=await i.bvh,i}}generate(e=null){let{staticGeometryGenerator:i,geometry:r,attributes:n}=this,o=i.objects;i.attributes=n,o.forEach(a=>{a.traverse(d=>{d.isSkinnedMesh&&d.skeleton&&d.skeleton.update()})});let s=i.generate(r),l=s.materials,c=s.changeType!==Yi||this._materialUuids===null||this._materialUuids.length!==length;if(!c){for(let a=0,d=l.length;a<d;a++)if(l[a].uuid!==this._materialUuids[a]){c=!0;break}}let h=Tc(l),{lights:f,iesTextures:u}=wc(o);if(c&&(ro(r,l,l),this._materialUuids=l.map(a=>a.uuid)),this.generateBVH){if(this.bvh instanceof Promise)throw new Error("PathTracingSceneGenerator: BVH is already building asynchronously.");if(s.changeType===ds){let a={strategy:2,maxLeafTris:1,indirect:!0,onProgress:e,...this.bvhOptions};this._buildAsync?this.bvh=this._bvhWorker.generate(r,a):this.bvh=new Oi(r,a)}else s.changeType===ms&&this.bvh.refit()}return{bvhChanged:s.changeType!==Yi,bvh:this.bvh,needsMaterialIndexUpdate:c,lights:f,iesTextures:u,geometry:r,materials:l,textures:h,objects:o}}};import{PerspectiveCamera as rf,Scene as sf,Vector2 as wa,Clock as nf,NormalBlending as of,NoBlending as Ta,AdditiveBlending as af}from"./three.module.js";import{RGBAFormat as As,FloatType as Is,Color as Fu,Vector2 as Du,WebGLRenderTarget as Cs,NoBlending as Eu,NormalBlending as Bu,Vector4 as Rs,NearestFilter as Ct}from"./three.module.js";import{BufferGeometry as Sc,Float32BufferAttribute as vo,OrthographicCamera as _c,Mesh as Ac}from"./three.module.js";var Ic=new _c(-1,1,1,-1,0,1),ps=class extends Sc{constructor(){super(),this.setAttribute("position",new vo([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new vo([0,2,0,0,2,0],2))}},Cc=new ps,ce=class{constructor(e){this._mesh=new Ac(Cc,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,Ic)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}};import{NoBlending as Pc}from"./three.module.js";import{ShaderMaterial as Rc}from"./three.module.js";var we=class extends Rc{set needsUpdate(e){super.needsUpdate=!0,this.dispatchEvent({type:"recompilation"})}constructor(e){super(e);for(let i in this.uniforms)Object.defineProperty(this,i,{get(){return this.uniforms[i].value},set(r){this.uniforms[i].value=r}})}setDefine(e,i=void 0){if(i==null){if(e in this.defines)return delete this.defines[e],this.needsUpdate=!0,!0}else if(this.defines[e]!==i)return this.defines[e]=i,this.needsUpdate=!0,!0;return!1}};var Qi=class extends we{constructor(e){super({blending:Pc,uniforms:{target1:{value:null},target2:{value:null},opacity:{value:1}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				uniform float opacity;

				uniform sampler2D target1;
				uniform sampler2D target2;

				varying vec2 vUv;

				void main() {

					vec4 color1 = texture2D( target1, vUv );
					vec4 color2 = texture2D( target2, vUv );

					float invOpacity = 1.0 - opacity;
					float totalAlpha = color1.a * invOpacity + color2.a * opacity;

					if ( color1.a != 0.0 || color2.a != 0.0 ) {

						gl_FragColor.rgb = color1.rgb * ( invOpacity * color1.a / totalAlpha ) + color2.rgb * ( opacity * color2.a / totalAlpha );
						gl_FragColor.a = totalAlpha;

					} else {

						gl_FragColor = vec4( 0.0 );

					}

				}`}),this.setValues(e)}};import{FloatType as Mc,NearestFilter as bo,NoBlending as Fc,RGBAFormat as Dc,Vector2 as Ec,WebGLRenderTarget as Bc}from"./three.module.js";function Ki(t=1){let e="uint";return t>1&&(e="uvec"+t),`
		${e} sobolReverseBits( ${e} x ) {

			x = ( ( ( x & 0xaaaaaaaau ) >> 1 ) | ( ( x & 0x55555555u ) << 1 ) );
			x = ( ( ( x & 0xccccccccu ) >> 2 ) | ( ( x & 0x33333333u ) << 2 ) );
			x = ( ( ( x & 0xf0f0f0f0u ) >> 4 ) | ( ( x & 0x0f0f0f0fu ) << 4 ) );
			x = ( ( ( x & 0xff00ff00u ) >> 8 ) | ( ( x & 0x00ff00ffu ) << 8 ) );
			return ( ( x >> 16 ) | ( x << 16 ) );

		}

		${e} sobolHashCombine( uint seed, ${e} v ) {

			return seed ^ ( v + ${e}( ( seed << 6 ) + ( seed >> 2 ) ) );

		}

		${e} sobolLaineKarrasPermutation( ${e} x, ${e} seed ) {

			x += seed;
			x ^= x * 0x6c50b47cu;
			x ^= x * 0xb82f1e52u;
			x ^= x * 0xc7afe638u;
			x ^= x * 0x8d22f6e6u;
			return x;

		}

		${e} nestedUniformScrambleBase2( ${e} x, ${e} seed ) {

			x = sobolLaineKarrasPermutation( x, seed );
			x = sobolReverseBits( x );
			return x;

		}
	`}function Zi(t=1){let e="uint",i="float",r="",n=".r",o="1u";return t>1&&(e="uvec"+t,i="vec"+t,r=t+"",t===2?(n=".rg",o="uvec2( 1u, 2u )"):t===3?(n=".rgb",o="uvec3( 1u, 2u, 3u )"):(n="",o="uvec4( 1u, 2u, 3u, 4u )")),`

		${i} sobol${r}( int effect ) {

			uint seed = sobolGetSeed( sobolBounceIndex, uint( effect ) );
			uint index = sobolPathIndex;

			uint shuffle_seed = sobolHashCombine( seed, 0u );
			uint shuffled_index = nestedUniformScrambleBase2( sobolReverseBits( index ), shuffle_seed );
			${i} sobol_pt = sobolGetTexturePoint( shuffled_index )${n};
			${e} result = ${e}( sobol_pt * 16777216.0 );

			${e} seed2 = sobolHashCombine( seed, ${o} );
			result = nestedUniformScrambleBase2( result, seed2 );

			return SOBOL_FACTOR * ${i}( result >> 8 );

		}
	`}var Ji=`

	// Utils
	const float SOBOL_FACTOR = 1.0 / 16777216.0;
	const uint SOBOL_MAX_POINTS = 256u * 256u;

	${Ki(1)}
	${Ki(2)}
	${Ki(3)}
	${Ki(4)}

	uint sobolHash( uint x ) {

		// finalizer from murmurhash3
		x ^= x >> 16;
		x *= 0x85ebca6bu;
		x ^= x >> 13;
		x *= 0xc2b2ae35u;
		x ^= x >> 16;
		return x;

	}

`,xo=`

	const uint SOBOL_DIRECTIONS_1[ 32 ] = uint[ 32 ](
		0x80000000u, 0xc0000000u, 0xa0000000u, 0xf0000000u,
		0x88000000u, 0xcc000000u, 0xaa000000u, 0xff000000u,
		0x80800000u, 0xc0c00000u, 0xa0a00000u, 0xf0f00000u,
		0x88880000u, 0xcccc0000u, 0xaaaa0000u, 0xffff0000u,
		0x80008000u, 0xc000c000u, 0xa000a000u, 0xf000f000u,
		0x88008800u, 0xcc00cc00u, 0xaa00aa00u, 0xff00ff00u,
		0x80808080u, 0xc0c0c0c0u, 0xa0a0a0a0u, 0xf0f0f0f0u,
		0x88888888u, 0xccccccccu, 0xaaaaaaaau, 0xffffffffu
	);

	const uint SOBOL_DIRECTIONS_2[ 32 ] = uint[ 32 ](
		0x80000000u, 0xc0000000u, 0x60000000u, 0x90000000u,
		0xe8000000u, 0x5c000000u, 0x8e000000u, 0xc5000000u,
		0x68800000u, 0x9cc00000u, 0xee600000u, 0x55900000u,
		0x80680000u, 0xc09c0000u, 0x60ee0000u, 0x90550000u,
		0xe8808000u, 0x5cc0c000u, 0x8e606000u, 0xc5909000u,
		0x6868e800u, 0x9c9c5c00u, 0xeeee8e00u, 0x5555c500u,
		0x8000e880u, 0xc0005cc0u, 0x60008e60u, 0x9000c590u,
		0xe8006868u, 0x5c009c9cu, 0x8e00eeeeu, 0xc5005555u
	);

	const uint SOBOL_DIRECTIONS_3[ 32 ] = uint[ 32 ](
		0x80000000u, 0xc0000000u, 0x20000000u, 0x50000000u,
		0xf8000000u, 0x74000000u, 0xa2000000u, 0x93000000u,
		0xd8800000u, 0x25400000u, 0x59e00000u, 0xe6d00000u,
		0x78080000u, 0xb40c0000u, 0x82020000u, 0xc3050000u,
		0x208f8000u, 0x51474000u, 0xfbea2000u, 0x75d93000u,
		0xa0858800u, 0x914e5400u, 0xdbe79e00u, 0x25db6d00u,
		0x58800080u, 0xe54000c0u, 0x79e00020u, 0xb6d00050u,
		0x800800f8u, 0xc00c0074u, 0x200200a2u, 0x50050093u
	);

	const uint SOBOL_DIRECTIONS_4[ 32 ] = uint[ 32 ](
		0x80000000u, 0x40000000u, 0x20000000u, 0xb0000000u,
		0xf8000000u, 0xdc000000u, 0x7a000000u, 0x9d000000u,
		0x5a800000u, 0x2fc00000u, 0xa1600000u, 0xf0b00000u,
		0xda880000u, 0x6fc40000u, 0x81620000u, 0x40bb0000u,
		0x22878000u, 0xb3c9c000u, 0xfb65a000u, 0xddb2d000u,
		0x78022800u, 0x9c0b3c00u, 0x5a0fb600u, 0x2d0ddb00u,
		0xa2878080u, 0xf3c9c040u, 0xdb65a020u, 0x6db2d0b0u,
		0x800228f8u, 0x400b3cdcu, 0x200fb67au, 0xb00ddb9du
	);

	uint getMaskedSobol( uint index, uint directions[ 32 ] ) {

		uint X = 0u;
		for ( int bit = 0; bit < 32; bit ++ ) {

			uint mask = ( index >> bit ) & 1u;
			X ^= mask * directions[ bit ];

		}
		return X;

	}

	vec4 generateSobolPoint( uint index ) {

		if ( index >= SOBOL_MAX_POINTS ) {

			return vec4( 0.0 );

		}

		// NOTE: this sobol "direction" is also available but we can't write out 5 components
		// uint x = index & 0x00ffffffu;
		uint x = sobolReverseBits( getMaskedSobol( index, SOBOL_DIRECTIONS_1 ) ) & 0x00ffffffu;
		uint y = sobolReverseBits( getMaskedSobol( index, SOBOL_DIRECTIONS_2 ) ) & 0x00ffffffu;
		uint z = sobolReverseBits( getMaskedSobol( index, SOBOL_DIRECTIONS_3 ) ) & 0x00ffffffu;
		uint w = sobolReverseBits( getMaskedSobol( index, SOBOL_DIRECTIONS_4 ) ) & 0x00ffffffu;

		return vec4( x, y, z, w ) * SOBOL_FACTOR;

	}

`,yo=`

	// Seeds
	uniform sampler2D sobolTexture;
	uint sobolPixelIndex = 0u;
	uint sobolPathIndex = 0u;
	uint sobolBounceIndex = 0u;

	uint sobolGetSeed( uint bounce, uint effect ) {

		return sobolHash(
			sobolHashCombine(
				sobolHashCombine(
					sobolHash( bounce ),
					sobolPixelIndex
				),
				effect
			)
		);

	}

	vec4 sobolGetTexturePoint( uint index ) {

		if ( index >= SOBOL_MAX_POINTS ) {

			index = index % SOBOL_MAX_POINTS;

		}

		uvec2 dim = uvec2( textureSize( sobolTexture, 0 ).xy );
		uint y = index / dim.x;
		uint x = index - y * dim.x;
		vec2 uv = vec2( x, y ) / vec2( dim );
		return texture( sobolTexture, uv );

	}

	${Zi(1)}
	${Zi(2)}
	${Zi(3)}
	${Zi(4)}

`;var gs=class extends we{constructor(){super({blending:Fc,uniforms:{resolution:{value:new Ec}},vertexShader:`

				varying vec2 vUv;
				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}
			`,fragmentShader:`

				${Ji}
				${xo}

				varying vec2 vUv;
				uniform vec2 resolution;
				void main() {

					uint index = uint( gl_FragCoord.y ) * uint( resolution.x ) + uint( gl_FragCoord.x );
					gl_FragColor = generateSobolPoint( index );

				}
			`})}},er=class{generate(e,i=256){let r=new Bc(i,i,{type:Mc,format:Dc,minFilter:bo,magFilter:bo,generateMipmaps:!1}),n=e.getRenderTarget();e.setRenderTarget(r);let o=new ce(new gs);return o.material.resolution.set(i,i),o.render(e),e.setRenderTarget(n),o.dispose(),r}};import{ClampToEdgeWrapping as ma,HalfFloatType as Pu,Matrix4 as vr,Vector2 as Mu}from"./three.module.js";import{PerspectiveCamera as Nc}from"./three.module.js";var tr=class extends Nc{set bokehSize(e){this.fStop=this.getFocalLength()/e}get bokehSize(){return this.getFocalLength()/this.fStop}constructor(...e){super(...e),this.fStop=1.4,this.apertureBlades=0,this.apertureRotation=0,this.focusDistance=25,this.anamorphicRatio=1}copy(e,i){return super.copy(e,i),this.fStop=e.fStop,this.apertureBlades=e.apertureBlades,this.apertureRotation=e.apertureRotation,this.focusDistance=e.focusDistance,this.anamorphicRatio=e.anamorphicRatio,this}};var ir=class{constructor(){this.bokehSize=0,this.apertureBlades=0,this.apertureRotation=0,this.focusDistance=10,this.anamorphicRatio=1}updateFrom(e){e instanceof tr?(this.bokehSize=e.bokehSize,this.apertureBlades=e.apertureBlades,this.apertureRotation=e.apertureRotation,this.focusDistance=e.focusDistance,this.anamorphicRatio=e.anamorphicRatio):(this.bokehSize=0,this.apertureRotation=0,this.apertureBlades=0,this.focusDistance=10,this.anamorphicRatio=1)}};import{DataTexture as vs,RedFormat as To,LinearFilter as _t,DataUtils as Ke,HalfFloatType as Ue,Source as zc,RepeatWrapping as xs,RGBAFormat as kc,FloatType as Lc,ClampToEdgeWrapping as Uc}from"./three.module.js";import{DataUtils as Oc}from"./three.module.js";function rr(t){let e=new Uint16Array(t.length);for(let i=0,r=t.length;i<r;++i)e[i]=Oc.toHalfFloat(t[i]);return e}function wo(t,e,i=0,r=t.length){let n=i,o=i+r-1;for(;n<o;){let s=n+o>>1;t[s]<e?n=s+1:o=s}return n-i}function Hc(t,e,i){return .2126*t+.7152*e+.0722*i}function Wc(t,e=Ue){let i=t.clone();i.source=new zc({...i.image});let{width:r,height:n,data:o}=i.image,s=o;if(i.type!==e){e===Ue?s=new Uint16Array(o.length):s=new Float32Array(o.length);let l;o instanceof Int8Array||o instanceof Int16Array||o instanceof Int32Array?l=2**(8*o.BYTES_PER_ELEMENT-1)-1:l=2**(8*o.BYTES_PER_ELEMENT)-1;for(let c=0,h=o.length;c<h;c++){let f=o[c];i.type===Ue&&(f=Ke.fromHalfFloat(o[c])),i.type!==Lc&&i.type!==Ue&&(f/=l),e===Ue&&(s[c]=Ke.toHalfFloat(f))}i.image.data=s,i.type=e}if(i.flipY){let l=s;s=s.slice();for(let c=0;c<n;c++)for(let h=0;h<r;h++){let f=n-c-1,u=4*(c*r+h),a=4*(f*r+h);s[a+0]=l[u+0],s[a+1]=l[u+1],s[a+2]=l[u+2],s[a+3]=l[u+3]}i.flipY=!1,i.image.data=s}return i}var sr=class{constructor(){let e=new vs(rr(new Float32Array([0,0,0,0])),1,1);e.type=Ue,e.format=kc,e.minFilter=_t,e.magFilter=_t,e.wrapS=xs,e.wrapT=xs,e.generateMipmaps=!1,e.needsUpdate=!0;let i=new vs(rr(new Float32Array([0,1])),1,2);i.type=Ue,i.format=To,i.minFilter=_t,i.magFilter=_t,i.generateMipmaps=!1,i.needsUpdate=!0;let r=new vs(rr(new Float32Array([0,0,1,1])),2,2);r.type=Ue,r.format=To,r.minFilter=_t,r.magFilter=_t,r.generateMipmaps=!1,r.needsUpdate=!0,this.map=e,this.marginalWeights=i,this.conditionalWeights=r,this.totalSum=0}dispose(){this.marginalWeights.dispose(),this.conditionalWeights.dispose(),this.map.dispose()}updateFrom(e){let i=Wc(e);i.wrapS=xs,i.wrapT=Uc;let{width:r,height:n,data:o}=i.image,s=new Float32Array(r*n),l=new Float32Array(r*n),c=new Float32Array(n),h=new Float32Array(n),f=0,u=0;for(let m=0;m<n;m++){let T=0;for(let p=0;p<r;p++){let v=m*r+p,y=Ke.fromHalfFloat(o[4*v+0]),w=Ke.fromHalfFloat(o[4*v+1]),I=Ke.fromHalfFloat(o[4*v+2]),S=Hc(y,w,I);T+=S,f+=S,s[v]=S,l[v]=T}if(T!==0)for(let p=m*r,v=m*r+r;p<v;p++)s[p]/=T,l[p]/=T;u+=T,c[m]=T,h[m]=u}if(u!==0)for(let m=0,T=c.length;m<T;m++)c[m]/=u,h[m]/=u;let a=new Uint16Array(n),d=new Uint16Array(r*n);for(let m=0;m<n;m++){let T=(m+1)/n,p=wo(h,T);a[m]=Ke.toHalfFloat((p+.5)/n)}for(let m=0;m<n;m++)for(let T=0;T<r;T++){let p=m*r+T,v=(T+1)/r,y=wo(l,v,m*r,r);d[p]=Ke.toHalfFloat((y+.5)/r)}this.dispose();let{marginalWeights:g,conditionalWeights:x}=this;g.image={width:n,height:1,data:a},g.needsUpdate=!0,x.image={width:r,height:n,data:d},x.needsUpdate=!0,this.totalSum=f,this.map=i}};import{DataTexture as Vc,RGBAFormat as Gc,ClampToEdgeWrapping as So,FloatType as qc,Vector3 as Qt,Quaternion as $c,Matrix4 as jc,NearestFilter as _o}from"./three.module.js";var ys=6,Yc=0,Xc=1,Qc=2,Kc=3,Zc=4,ve=new Qt,ae=new Qt,Ao=new jc,At=new $c,Io=new Qt,It=new Qt,Jc=new Qt(0,1,0),nr=class{constructor(){let e=new Vc(new Float32Array(4),1,1);e.format=Gc,e.type=qc,e.wrapS=So,e.wrapT=So,e.generateMipmaps=!1,e.minFilter=_o,e.magFilter=_o,this.tex=e,this.count=0}updateFrom(e,i=[]){let r=this.tex,n=Math.max(e.length*ys,1),o=Math.ceil(Math.sqrt(n));r.image.width!==o&&(r.dispose(),r.image.data=new Float32Array(o*o*4),r.image.width=o,r.image.height=o);let s=r.image.data;for(let c=0,h=e.length;c<h;c++){let f=e[c],u=c*ys*4,a=0;for(let g=0;g<ys*4;g++)s[u+g]=0;f.getWorldPosition(ae),s[u+a++]=ae.x,s[u+a++]=ae.y,s[u+a++]=ae.z;let d=Yc;if(f.isRectAreaLight&&f.isCircular?d=Xc:f.isSpotLight?d=Qc:f.isDirectionalLight?d=Kc:f.isPointLight&&(d=Zc),s[u+a++]=d,s[u+a++]=f.color.r,s[u+a++]=f.color.g,s[u+a++]=f.color.b,s[u+a++]=f.intensity,f.getWorldQuaternion(At),f.isRectAreaLight)ve.set(f.width,0,0).applyQuaternion(At),s[u+a++]=ve.x,s[u+a++]=ve.y,s[u+a++]=ve.z,a++,ae.set(0,f.height,0).applyQuaternion(At),s[u+a++]=ae.x,s[u+a++]=ae.y,s[u+a++]=ae.z,s[u+a++]=ve.cross(ae).length()*(f.isCircular?Math.PI/4:1);else if(f.isSpotLight){let g=f.radius||0;Io.setFromMatrixPosition(f.matrixWorld),It.setFromMatrixPosition(f.target.matrixWorld),Ao.lookAt(Io,It,Jc),At.setFromRotationMatrix(Ao),ve.set(1,0,0).applyQuaternion(At),s[u+a++]=ve.x,s[u+a++]=ve.y,s[u+a++]=ve.z,a++,ae.set(0,1,0).applyQuaternion(At),s[u+a++]=ae.x,s[u+a++]=ae.y,s[u+a++]=ae.z,s[u+a++]=Math.PI*g*g,s[u+a++]=g,s[u+a++]=f.decay,s[u+a++]=f.distance,s[u+a++]=Math.cos(f.angle),s[u+a++]=Math.cos(f.angle*(1-f.penumbra)),s[u+a++]=f.iesMap?i.indexOf(f.iesMap):-1}else if(f.isPointLight){let g=ve.setFromMatrixPosition(f.matrixWorld);s[u+a++]=g.x,s[u+a++]=g.y,s[u+a++]=g.z,a++,a+=4,a+=1,s[u+a++]=f.decay,s[u+a++]=f.distance}else if(f.isDirectionalLight){let g=ve.setFromMatrixPosition(f.matrixWorld),x=ae.setFromMatrixPosition(f.target.matrixWorld);It.subVectors(g,x).normalize(),s[u+a++]=It.x,s[u+a++]=It.y,s[u+a++]=It.z}}this.count=e.length;let l=St(s.buffer);return this.hash!==l?(this.hash=l,r.needsUpdate=!0,!0):!1}};import{DataArrayTexture as eu,FloatType as tu,RGBAFormat as iu}from"./three.module.js";function Co(t,e,i,r,n){if(e>r)throw new Error;let o=t.length/e,s=t.constructor.BYTES_PER_ELEMENT*8,l=1;switch(t.constructor){case Uint8Array:case Uint16Array:case Uint32Array:l=2**s-1;break;case Int8Array:case Int16Array:case Int32Array:l=2**(s-1)-1;break}for(let c=0;c<o;c++){let h=4*c,f=e*c;for(let u=0;u<r;u++)i[n+h+u]=e>=u+1?t[f+u]/l:0}}var or=class extends eu{constructor(){super(),this._textures=[],this.type=tu,this.format=iu,this.internalFormat="RGBA32F"}updateAttribute(e,i){let r=this._textures[e];r.updateFrom(i);let n=r.image,o=this.image;if(n.width!==o.width||n.height!==o.height)throw new Error("FloatAttributeTextureArray: Attribute must be the same dimensions when updating single layer.");let{width:s,height:l,data:c}=o,f=s*l*4*e,u=i.itemSize;u===3&&(u=4),Co(r.image.data,u,c,4,f),this.dispose(),this.needsUpdate=!0}setAttributes(e){let i=e[0].count,r=e.length;for(let u=0,a=r;u<a;u++)if(e[u].count!==i)throw new Error("FloatAttributeTextureArray: All attributes must have the same item count.");let n=this._textures;for(;n.length<r;){let u=new wt;n.push(u)}for(;n.length>r;)n.pop();for(let u=0,a=r;u<a;u++)n[u].updateFrom(e[u]);let s=n[0].image,l=this.image;(s.width!==l.width||s.height!==l.height||s.depth!==r)&&(l.width=s.width,l.height=s.height,l.depth=r,l.data=new Float32Array(l.width*l.height*l.depth*4));let{data:c,width:h,height:f}=l;for(let u=0,a=r;u<a;u++){let d=n[u],x=h*f*4*u,m=e[u].itemSize;m===3&&(m=4),Co(d.image.data,m,c,4,x)}this.dispose(),this.needsUpdate=!0}};var ar=class extends or{updateNormalAttribute(e){this.updateAttribute(0,e)}updateTangentAttribute(e){this.updateAttribute(1,e)}updateUvAttribute(e){this.updateAttribute(2,e)}updateColorAttribute(e){this.updateAttribute(3,e)}updateFrom(e,i,r,n){this.setAttributes([e,i,r,n])}};import{DataTexture as su,RGBAFormat as nu,ClampToEdgeWrapping as Fo,FloatType as ou,FrontSide as au,BackSide as lu,DoubleSide as cu,NearestFilter as Do}from"./three.module.js";function bs(t,e){return t.uuid<e.uuid?1:t.uuid>e.uuid?-1:0}function lr(t){return`${t.source.uuid}:${t.colorSpace}`}function ru(t){let e=new Set,i=[];for(let r=0,n=t.length;r<n;r++){let o=t[r],s=lr(o);e.has(s)||(e.add(s),i.push(o))}return i}function Ro(t){let e=t.map(r=>r.iesMap||null).filter(r=>r),i=new Set(e);return Array.from(i).sort(bs)}function Po(t){let e=new Set;for(let r=0,n=t.length;r<n;r++){let o=t[r];for(let s in o){let l=o[s];l&&l.isTexture&&e.add(l)}}let i=Array.from(e);return ru(i).sort(bs)}function Mo(t){let e=[];return t.traverse(i=>{i.visible&&(i.isRectAreaLight||i.isSpotLight||i.isPointLight||i.isDirectionalLight)&&e.push(i)}),e.sort(bs)}var ur=47,Eo=ur*4,Ts=class{constructor(){this._features={}}isUsed(e){return e in this._features}setUsed(e,i=!0){i===!1?delete this._features[e]:this._features[e]=!0}reset(){this._features={}}},cr=class extends su{constructor(){super(new Float32Array(4),1,1),this.format=nu,this.type=ou,this.wrapS=Fo,this.wrapT=Fo,this.minFilter=Do,this.magFilter=Do,this.generateMipmaps=!1,this.features=new Ts}updateFrom(e,i){function r(g,x,m=-1){if(x in g&&g[x]){let T=lr(g[x]);return u[T]}else return m}function n(g,x,m){return x in g?g[x]:m}function o(g,x,m,T){let p=g[x]&&g[x].isTexture?g[x]:null;if(p){p.matrixAutoUpdate&&p.updateMatrix();let v=p.matrix.elements,y=0;m[T+y++]=v[0],m[T+y++]=v[3],m[T+y++]=v[6],y++,m[T+y++]=v[1],m[T+y++]=v[4],m[T+y++]=v[7],y++}return 8}let s=0,l=e.length*ur,c=Math.ceil(Math.sqrt(l))||1,{image:h,features:f}=this,u={};for(let g=0,x=i.length;g<x;g++)u[lr(i[g])]=g;h.width!==c&&(this.dispose(),h.data=new Float32Array(c*c*4),h.width=c,h.height=c);let a=h.data;f.reset();for(let g=0,x=e.length;g<x;g++){let m=e[g];if(m.isFogVolumeMaterial){f.setUsed("FOG");for(let v=0;v<Eo;v++)a[s+v]=0;a[s+0+0]=m.color.r,a[s+0+1]=m.color.g,a[s+0+2]=m.color.b,a[s+8+3]=n(m,"emissiveIntensity",0),a[s+12+0]=m.emissive.r,a[s+12+1]=m.emissive.g,a[s+12+2]=m.emissive.b,a[s+52+1]=m.density,a[s+52+3]=0,a[s+56+2]=4,s+=Eo;continue}a[s++]=m.color.r,a[s++]=m.color.g,a[s++]=m.color.b,a[s++]=r(m,"map"),a[s++]=n(m,"metalness",0),a[s++]=r(m,"metalnessMap"),a[s++]=n(m,"roughness",0),a[s++]=r(m,"roughnessMap"),a[s++]=n(m,"ior",1.5),a[s++]=n(m,"transmission",0),a[s++]=r(m,"transmissionMap"),a[s++]=n(m,"emissiveIntensity",0),"emissive"in m?(a[s++]=m.emissive.r,a[s++]=m.emissive.g,a[s++]=m.emissive.b):(a[s++]=0,a[s++]=0,a[s++]=0),a[s++]=r(m,"emissiveMap"),a[s++]=r(m,"normalMap"),"normalScale"in m?(a[s++]=m.normalScale.x,a[s++]=m.normalScale.y):(a[s++]=1,a[s++]=1),a[s++]=n(m,"clearcoat",0),a[s++]=r(m,"clearcoatMap"),a[s++]=n(m,"clearcoatRoughness",0),a[s++]=r(m,"clearcoatRoughnessMap"),a[s++]=r(m,"clearcoatNormalMap"),"clearcoatNormalScale"in m?(a[s++]=m.clearcoatNormalScale.x,a[s++]=m.clearcoatNormalScale.y):(a[s++]=1,a[s++]=1),s++,a[s++]=n(m,"sheen",0),"sheenColor"in m?(a[s++]=m.sheenColor.r,a[s++]=m.sheenColor.g,a[s++]=m.sheenColor.b):(a[s++]=0,a[s++]=0,a[s++]=0),a[s++]=r(m,"sheenColorMap"),a[s++]=n(m,"sheenRoughness",0),a[s++]=r(m,"sheenRoughnessMap"),a[s++]=r(m,"iridescenceMap"),a[s++]=r(m,"iridescenceThicknessMap"),a[s++]=n(m,"iridescence",0),a[s++]=n(m,"iridescenceIOR",1.3);let T=n(m,"iridescenceThicknessRange",[100,400]);a[s++]=T[0],a[s++]=T[1],"specularColor"in m?(a[s++]=m.specularColor.r,a[s++]=m.specularColor.g,a[s++]=m.specularColor.b):(a[s++]=1,a[s++]=1,a[s++]=1),a[s++]=r(m,"specularColorMap"),a[s++]=n(m,"specularIntensity",1),a[s++]=r(m,"specularIntensityMap");let p=n(m,"thickness",0)===0&&n(m,"attenuationDistance",1/0)===1/0;if(a[s++]=Number(p),s++,"attenuationColor"in m?(a[s++]=m.attenuationColor.r,a[s++]=m.attenuationColor.g,a[s++]=m.attenuationColor.b):(a[s++]=1,a[s++]=1,a[s++]=1),a[s++]=n(m,"attenuationDistance",1/0),a[s++]=r(m,"alphaMap"),a[s++]=m.opacity,a[s++]=m.alphaTest,!p&&m.transmission>0)a[s++]=0;else switch(m.side){case au:a[s++]=1;break;case lu:a[s++]=-1;break;case cu:a[s++]=0;break}a[s++]=Number(n(m,"matte",!1)),a[s++]=Number(n(m,"castShadow",!0)),a[s++]=Number(m.vertexColors)|Number(m.flatShading)<<1,a[s++]=Number(m.transparent),s+=o(m,"map",a,s),s+=o(m,"metalnessMap",a,s),s+=o(m,"roughnessMap",a,s),s+=o(m,"transmissionMap",a,s),s+=o(m,"emissiveMap",a,s),s+=o(m,"normalMap",a,s),s+=o(m,"clearcoatMap",a,s),s+=o(m,"clearcoatNormalMap",a,s),s+=o(m,"clearcoatRoughnessMap",a,s),s+=o(m,"sheenColorMap",a,s),s+=o(m,"sheenRoughnessMap",a,s),s+=o(m,"iridescenceMap",a,s),s+=o(m,"iridescenceThicknessMap",a,s),s+=o(m,"specularColorMap",a,s),s+=o(m,"specularIntensityMap",a,s),s+=o(m,"alphaMap",a,s)}let d=St(a.buffer);return this.hash!==d?(this.hash=d,this.needsUpdate=!0,!0):!1}};import{WebGLArrayRenderTarget as uu,RGBAFormat as fu,UnsignedByteType as hu,Color as mu,RepeatWrapping as Bo,LinearFilter as No,NoToneMapping as du,ShaderMaterial as pu}from"./three.module.js";var Oo=new mu;function gu(t){return t?`${t.uuid}:${t.version}`:null}function vu(t,e){for(let i in e)i in t&&(t[i]=e[i])}var Kt=class extends uu{constructor(e,i,r){let n={format:fu,type:hu,minFilter:No,magFilter:No,wrapS:Bo,wrapT:Bo,generateMipmaps:!1,...r};super(e,i,1,n),vu(this.texture,n),this.texture.setTextures=(...s)=>{this.setTextures(...s)},this.hashes=[null];let o=new ce(new ws);this.fsQuad=o}setTextures(e,i,r=this.width,n=this.height){let o=e.getRenderTarget(),s=e.toneMapping,l=e.getClearAlpha();e.getClearColor(Oo);let c=i.length||1;(r!==this.width||n!==this.height||this.depth!==c)&&(this.setSize(r,n,c),this.hashes=new Array(c).fill(null)),e.setClearColor(0,0),e.toneMapping=du;let h=this.fsQuad,f=this.hashes,u=!1;for(let a=0,d=c;a<d;a++){let g=i[a],x=gu(g);g&&(f[a]!==x||g.isWebGLRenderTarget)&&(g.matrixAutoUpdate=!1,g.matrix.identity(),h.material.map=g,e.setRenderTarget(this,a),h.render(e),g.updateMatrix(),g.matrixAutoUpdate=!0,f[a]=x,u=!0)}return h.material.map=null,e.setClearColor(Oo,l),e.setRenderTarget(o),e.toneMapping=s,u}dispose(){super.dispose(),this.fsQuad.dispose()}},ws=class extends pu{get map(){return this.uniforms.map.value}set map(e){this.uniforms.map.value=e}constructor(){super({uniforms:{map:{value:null}},vertexShader:`
				varying vec2 vUv;
				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}
			`,fragmentShader:`
				uniform sampler2D map;
				varying vec2 vUv;
				void main() {

					gl_FragColor = texture2D( map, vUv );

				}
			`})}};import{DataTexture as yu,FloatType as bu,NearestFilter as zo,RGBAFormat as Tu}from"./three.module.js";function xu(t,e=Math.random()){for(let i=t.length-1;i>0;i--){let r=Math.floor(e()*(i+1)),n=t[i];t[i]=t[r],t[r]=n}return t}var fr=class{constructor(e,i,r=Math.random){let n=e**i,o=new Uint16Array(n),s=n;for(let l=0;l<n;l++)o[l]=l;this.samples=new Float32Array(i),this.strataCount=e,this.reset=function(){for(let l=0;l<n;l++)o[l]=l;s=0},this.reshuffle=function(){s=0},this.next=function(){let{samples:l}=this;s>=o.length&&(xu(o,r),this.reshuffle());let c=o[s++];for(let h=0;h<i;h++)l[h]=(c%e+r())/e,c=Math.floor(c/e);return l}}};var hr=class{constructor(e,i,r=Math.random){let n=0;for(let c of i)n+=c;let o=new Float32Array(n),s=[],l=0;for(let c of i){let h=new fr(e,c,r);h.samples=new Float32Array(o.buffer,l,h.samples.length),l+=h.samples.length*4,s.push(h)}this.samples=o,this.strataCount=e,this.next=function(){for(let c of s)c.next();return o},this.reshuffle=function(){for(let c of s)c.reshuffle()},this.reset=function(){for(let c of s)c.reset()}}};var Ss=class{constructor(e=0){this.m=2147483648,this.a=1103515245,this.c=12345,this.seed=e}nextInt(){return this.seed=(this.a*this.seed+this.c)%this.m,this.seed}nextFloat(){return this.nextInt()/(this.m-1)}},mr=class extends yu{constructor(e=1,i=1,r=8){super(new Float32Array(1),1,1,Tu,bu),this.minFilter=zo,this.magFilter=zo,this.strata=r,this.sampler=null,this.generator=new Ss,this.stableNoise=!1,this.random=()=>this.stableNoise?this.generator.nextFloat():Math.random(),this.init(e,i,r)}init(e=this.image.height,i=this.image.width,r=this.strata){let{image:n}=this;if(n.width===i&&n.height===e&&this.sampler!==null)return;let o=new Array(e*i).fill(4),s=new hr(r,o,this.random);n.width=i,n.height=e,n.data=s.samples,this.sampler=s,this.dispose(),this.next()}next(){this.sampler.next(),this.needsUpdate=!0}reset(){this.sampler.reset(),this.generator.seed=0}};import{DataTexture as wu,FloatType as Su,NearestFilter as Uo,RGBAFormat as Ho,RGFormat as _u,RedFormat as Au}from"./three.module.js";function ko(t,e=Math.random){for(let i=t.length-1;i>0;i--){let r=~~((e()-1e-6)*i),n=t[i];t[i]=t[r],t[r]=n}}function Lo(t,e){t.fill(0);for(let i=0;i<e;i++)t[i]=1}var Zt=class{constructor(e){this.count=0,this.size=-1,this.sigma=-1,this.radius=-1,this.lookupTable=null,this.score=null,this.binaryPattern=null,this.resize(e),this.setSigma(1.5)}findVoid(){let{score:e,binaryPattern:i}=this,r=1/0,n=-1;for(let o=0,s=i.length;o<s;o++){if(i[o]!==0)continue;let l=e[o];l<r&&(r=l,n=o)}return n}findCluster(){let{score:e,binaryPattern:i}=this,r=-1/0,n=-1;for(let o=0,s=i.length;o<s;o++){if(i[o]!==1)continue;let l=e[o];l>r&&(r=l,n=o)}return n}setSigma(e){if(e===this.sigma)return;let i=~~(Math.sqrt(20*e**2)+1),r=2*i+1,n=new Float32Array(r*r),o=e*e;for(let s=-i;s<=i;s++)for(let l=-i;l<=i;l++){let c=(i+l)*r+s+i,h=s*s+l*l;n[c]=Math.E**(-h/(2*o))}this.lookupTable=n,this.sigma=e,this.radius=i}resize(e){this.size!==e&&(this.size=e,this.score=new Float32Array(e*e),this.binaryPattern=new Uint8Array(e*e))}invert(){let{binaryPattern:e,score:i,size:r}=this;i.fill(0);for(let n=0,o=e.length;n<o;n++)if(e[n]===0){let s=~~(n/r),l=n-s*r;this.updateScore(l,s,1),e[n]=1}else e[n]=0}updateScore(e,i,r){let{size:n,score:o,lookupTable:s}=this,l=this.radius,c=2*l+1;for(let h=-l;h<=l;h++)for(let f=-l;f<=l;f++){let u=(l+f)*c+h+l,a=s[u],d=e+h;d=d<0?n+d:d%n;let g=i+f;g=g<0?n+g:g%n;let x=g*n+d;o[x]+=r*a}}addPointIndex(e){this.binaryPattern[e]=1;let i=this.size,r=~~(e/i),n=e-r*i;this.updateScore(n,r,1),this.count++}removePointIndex(e){this.binaryPattern[e]=0;let i=this.size,r=~~(e/i),n=e-r*i;this.updateScore(n,r,-1),this.count--}copy(e){this.resize(e.size),this.score.set(e.score),this.binaryPattern.set(e.binaryPattern),this.setSigma(e.sigma),this.count=e.count}};var dr=class{constructor(){this.random=Math.random,this.sigma=1.5,this.size=64,this.majorityPointsRatio=.1,this.samples=new Zt(1),this.savedSamples=new Zt(1)}generate(){let{samples:e,savedSamples:i,sigma:r,majorityPointsRatio:n,size:o}=this;e.resize(o),e.setSigma(r);let s=Math.floor(o*o*n),l=e.binaryPattern;Lo(l,s),ko(l,this.random);for(let u=0,a=l.length;u<a;u++)l[u]===1&&e.addPointIndex(u);for(;;){let u=e.findCluster();e.removePointIndex(u);let a=e.findVoid();if(u===a){e.addPointIndex(u);break}e.addPointIndex(a)}let c=new Uint32Array(o*o);i.copy(e);let h;for(h=e.count-1;h>=0;){let u=e.findCluster();e.removePointIndex(u),c[u]=h,h--}let f=o*o;for(h=i.count;h<f/2;){let u=i.findVoid();i.addPointIndex(u),c[u]=h,h++}for(i.invert();h<f;){let u=i.findCluster();i.removePointIndex(u),c[u]=h,h++}return{data:c,maxValue:f}}};function Iu(t){return t>=3?4:t}function Cu(t){switch(t){case 1:return Au;case 2:return _u;default:return Ho}}var pr=class extends wu{constructor(e=64,i=1){super(new Float32Array(4),1,1,Ho,Su),this.minFilter=Uo,this.magFilter=Uo,this.size=e,this.channels=i,this.update()}update(){let e=this.channels,i=this.size,r=new dr;r.channels=e,r.size=i;let n=Iu(e),o=Cu(n);(this.image.width!==i||o!==this.format)&&(this.image.width=i,this.image.height=i,this.image.data=new Float32Array(i**2*n),this.format=o,this.dispose());let s=this.image.data;for(let l=0,c=e;l<c;l++){let h=r.generate(),f=h.data,u=h.maxValue;for(let a=0,d=f.length;a<d;a++){let g=f[a]/u;s[a*n+l]=g}}this.needsUpdate=!0}};var Wo=`

	struct PhysicalCamera {

		float focusDistance;
		float anamorphicRatio;
		float bokehSize;
		int apertureBlades;
		float apertureRotation;

	};

`;var Vo=`

	struct EquirectHdrInfo {

		sampler2D marginalWeights;
		sampler2D conditionalWeights;
		sampler2D map;

		float totalSum;

	};

`;var Go=`

	#define RECT_AREA_LIGHT_TYPE 0
	#define CIRC_AREA_LIGHT_TYPE 1
	#define SPOT_LIGHT_TYPE 2
	#define DIR_LIGHT_TYPE 3
	#define POINT_LIGHT_TYPE 4

	struct LightsInfo {

		sampler2D tex;
		uint count;

	};

	struct Light {

		vec3 position;
		int type;

		vec3 color;
		float intensity;

		vec3 u;
		vec3 v;
		float area;

		// spot light fields
		float radius;
		float near;
		float decay;
		float distance;
		float coneCos;
		float penumbraCos;
		int iesProfile;

	};

	Light readLightInfo( sampler2D tex, uint index ) {

		uint i = index * 6u;

		vec4 s0 = texelFetch1D( tex, i + 0u );
		vec4 s1 = texelFetch1D( tex, i + 1u );
		vec4 s2 = texelFetch1D( tex, i + 2u );
		vec4 s3 = texelFetch1D( tex, i + 3u );

		Light l;
		l.position = s0.rgb;
		l.type = int( round( s0.a ) );

		l.color = s1.rgb;
		l.intensity = s1.a;

		l.u = s2.rgb;
		l.v = s3.rgb;
		l.area = s3.a;

		if ( l.type == SPOT_LIGHT_TYPE || l.type == POINT_LIGHT_TYPE ) {

			vec4 s4 = texelFetch1D( tex, i + 4u );
			vec4 s5 = texelFetch1D( tex, i + 5u );
			l.radius = s4.r;
			l.decay = s4.g;
			l.distance = s4.b;
			l.coneCos = s4.a;

			l.penumbraCos = s5.r;
			l.iesProfile = int( round( s5.g ) );

		} else {

			l.radius = 0.0;
			l.decay = 0.0;
			l.distance = 0.0;

			l.coneCos = 0.0;
			l.penumbraCos = 0.0;
			l.iesProfile = - 1;

		}

		return l;

	}

`;var qo=`

	struct Material {

		vec3 color;
		int map;

		float metalness;
		int metalnessMap;

		float roughness;
		int roughnessMap;

		float ior;
		float transmission;
		int transmissionMap;

		float emissiveIntensity;
		vec3 emissive;
		int emissiveMap;

		int normalMap;
		vec2 normalScale;

		float clearcoat;
		int clearcoatMap;
		int clearcoatNormalMap;
		vec2 clearcoatNormalScale;
		float clearcoatRoughness;
		int clearcoatRoughnessMap;

		int iridescenceMap;
		int iridescenceThicknessMap;
		float iridescence;
		float iridescenceIor;
		float iridescenceThicknessMinimum;
		float iridescenceThicknessMaximum;

		vec3 specularColor;
		int specularColorMap;

		float specularIntensity;
		int specularIntensityMap;
		bool thinFilm;

		vec3 attenuationColor;
		float attenuationDistance;

		int alphaMap;

		bool castShadow;
		float opacity;
		float alphaTest;

		float side;
		bool matte;

		float sheen;
		vec3 sheenColor;
		int sheenColorMap;
		float sheenRoughness;
		int sheenRoughnessMap;

		bool vertexColors;
		bool flatShading;
		bool transparent;
		bool fogVolume;

		mat3 mapTransform;
		mat3 metalnessMapTransform;
		mat3 roughnessMapTransform;
		mat3 transmissionMapTransform;
		mat3 emissiveMapTransform;
		mat3 normalMapTransform;
		mat3 clearcoatMapTransform;
		mat3 clearcoatNormalMapTransform;
		mat3 clearcoatRoughnessMapTransform;
		mat3 sheenColorMapTransform;
		mat3 sheenRoughnessMapTransform;
		mat3 iridescenceMapTransform;
		mat3 iridescenceThicknessMapTransform;
		mat3 specularColorMapTransform;
		mat3 specularIntensityMapTransform;
		mat3 alphaMapTransform;

	};

	mat3 readTextureTransform( sampler2D tex, uint index ) {

		mat3 textureTransform;

		vec4 row1 = texelFetch1D( tex, index );
		vec4 row2 = texelFetch1D( tex, index + 1u );

		textureTransform[0] = vec3(row1.r, row2.r, 0.0);
		textureTransform[1] = vec3(row1.g, row2.g, 0.0);
		textureTransform[2] = vec3(row1.b, row2.b, 1.0);

		return textureTransform;

	}

	Material readMaterialInfo( sampler2D tex, uint index ) {

		uint i = index * uint( MATERIAL_PIXELS );

		vec4 s0 = texelFetch1D( tex, i + 0u );
		vec4 s1 = texelFetch1D( tex, i + 1u );
		vec4 s2 = texelFetch1D( tex, i + 2u );
		vec4 s3 = texelFetch1D( tex, i + 3u );
		vec4 s4 = texelFetch1D( tex, i + 4u );
		vec4 s5 = texelFetch1D( tex, i + 5u );
		vec4 s6 = texelFetch1D( tex, i + 6u );
		vec4 s7 = texelFetch1D( tex, i + 7u );
		vec4 s8 = texelFetch1D( tex, i + 8u );
		vec4 s9 = texelFetch1D( tex, i + 9u );
		vec4 s10 = texelFetch1D( tex, i + 10u );
		vec4 s11 = texelFetch1D( tex, i + 11u );
		vec4 s12 = texelFetch1D( tex, i + 12u );
		vec4 s13 = texelFetch1D( tex, i + 13u );
		vec4 s14 = texelFetch1D( tex, i + 14u );

		Material m;
		m.color = s0.rgb;
		m.map = int( round( s0.a ) );

		m.metalness = s1.r;
		m.metalnessMap = int( round( s1.g ) );
		m.roughness = s1.b;
		m.roughnessMap = int( round( s1.a ) );

		m.ior = s2.r;
		m.transmission = s2.g;
		m.transmissionMap = int( round( s2.b ) );
		m.emissiveIntensity = s2.a;

		m.emissive = s3.rgb;
		m.emissiveMap = int( round( s3.a ) );

		m.normalMap = int( round( s4.r ) );
		m.normalScale = s4.gb;

		m.clearcoat = s4.a;
		m.clearcoatMap = int( round( s5.r ) );
		m.clearcoatRoughness = s5.g;
		m.clearcoatRoughnessMap = int( round( s5.b ) );
		m.clearcoatNormalMap = int( round( s5.a ) );
		m.clearcoatNormalScale = s6.rg;

		m.sheen = s6.a;
		m.sheenColor = s7.rgb;
		m.sheenColorMap = int( round( s7.a ) );
		m.sheenRoughness = s8.r;
		m.sheenRoughnessMap = int( round( s8.g ) );

		m.iridescenceMap = int( round( s8.b ) );
		m.iridescenceThicknessMap = int( round( s8.a ) );
		m.iridescence = s9.r;
		m.iridescenceIor = s9.g;
		m.iridescenceThicknessMinimum = s9.b;
		m.iridescenceThicknessMaximum = s9.a;

		m.specularColor = s10.rgb;
		m.specularColorMap = int( round( s10.a ) );

		m.specularIntensity = s11.r;
		m.specularIntensityMap = int( round( s11.g ) );
		m.thinFilm = bool( s11.b );

		m.attenuationColor = s12.rgb;
		m.attenuationDistance = s12.a;

		m.alphaMap = int( round( s13.r ) );

		m.opacity = s13.g;
		m.alphaTest = s13.b;
		m.side = s13.a;

		m.matte = bool( s14.r );
		m.castShadow = bool( s14.g );
		m.vertexColors = bool( int( s14.b ) & 1 );
		m.flatShading = bool( int( s14.b ) & 2 );
		m.fogVolume = bool( int( s14.b ) & 4 );
		m.transparent = bool( s14.a );

		uint firstTextureTransformIdx = i + 15u;

		// mat3( 1.0 ) is an identity matrix
		m.mapTransform = m.map == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx );
		m.metalnessMapTransform = m.metalnessMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 2u );
		m.roughnessMapTransform = m.roughnessMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 4u );
		m.transmissionMapTransform = m.transmissionMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 6u );
		m.emissiveMapTransform = m.emissiveMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 8u );
		m.normalMapTransform = m.normalMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 10u );
		m.clearcoatMapTransform = m.clearcoatMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 12u );
		m.clearcoatNormalMapTransform = m.clearcoatNormalMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 14u );
		m.clearcoatRoughnessMapTransform = m.clearcoatRoughnessMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 16u );
		m.sheenColorMapTransform = m.sheenColorMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 18u );
		m.sheenRoughnessMapTransform = m.sheenRoughnessMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 20u );
		m.iridescenceMapTransform = m.iridescenceMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 22u );
		m.iridescenceThicknessMapTransform = m.iridescenceThicknessMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 24u );
		m.specularColorMapTransform = m.specularColorMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 26u );
		m.specularIntensityMapTransform = m.specularIntensityMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 28u );
		m.alphaMapTransform = m.alphaMap == - 1 ? mat3( 1.0 ) : readTextureTransform( tex, firstTextureTransformIdx + 30u );

		return m;

	}

`;var $o=`

	struct SurfaceRecord {

		// surface type
		bool volumeParticle;

		// geometry
		vec3 faceNormal;
		bool frontFace;
		vec3 normal;
		mat3 normalBasis;
		mat3 normalInvBasis;

		// cached properties
		float eta;
		float f0;

		// material
		float roughness;
		float filteredRoughness;
		float metalness;
		vec3 color;
		vec3 emission;

		// transmission
		float ior;
		float transmission;
		bool thinFilm;
		vec3 attenuationColor;
		float attenuationDistance;

		// clearcoat
		vec3 clearcoatNormal;
		mat3 clearcoatBasis;
		mat3 clearcoatInvBasis;
		float clearcoat;
		float clearcoatRoughness;
		float filteredClearcoatRoughness;

		// sheen
		float sheen;
		vec3 sheenColor;
		float sheenRoughness;

		// iridescence
		float iridescence;
		float iridescenceIor;
		float iridescenceThickness;

		// specular
		vec3 specularColor;
		float specularIntensity;
	};

	struct ScatterRecord {
		float specularPdf;
		float pdf;
		vec3 direction;
		vec3 color;
	};

`;var jo=`

	// samples the the given environment map in the given direction
	vec3 sampleEquirectColor( sampler2D envMap, vec3 direction ) {

		return texture2D( envMap, equirectDirectionToUv( direction ) ).rgb;

	}

	// gets the pdf of the given direction to sample
	float equirectDirectionPdf( vec3 direction ) {

		vec2 uv = equirectDirectionToUv( direction );
		float theta = uv.y * PI;
		float sinTheta = sin( theta );
		if ( sinTheta == 0.0 ) {

			return 0.0;

		}

		return 1.0 / ( 2.0 * PI * PI * sinTheta );

	}

	// samples the color given env map with CDF and returns the pdf of the direction
	float sampleEquirect( vec3 direction, inout vec3 color ) {

		float totalSum = envMapInfo.totalSum;
		if ( totalSum == 0.0 ) {

			color = vec3( 0.0 );
			return 1.0;

		}

		vec2 uv = equirectDirectionToUv( direction );
		color = texture2D( envMapInfo.map, uv ).rgb;

		float lum = luminance( color );
		ivec2 resolution = textureSize( envMapInfo.map, 0 );
		float pdf = lum / totalSum;

		return float( resolution.x * resolution.y ) * pdf * equirectDirectionPdf( direction );

	}

	// samples a direction of the envmap with color and retrieves pdf
	float sampleEquirectProbability( vec2 r, inout vec3 color, inout vec3 direction ) {

		// sample env map cdf
		float v = texture2D( envMapInfo.marginalWeights, vec2( r.x, 0.0 ) ).x;
		float u = texture2D( envMapInfo.conditionalWeights, vec2( r.y, v ) ).x;
		vec2 uv = vec2( u, v );

		vec3 derivedDirection = equirectUvToDirection( uv );
		direction = derivedDirection;
		color = texture2D( envMapInfo.map, uv ).rgb;

		float totalSum = envMapInfo.totalSum;
		float lum = luminance( color );
		ivec2 resolution = textureSize( envMapInfo.map, 0 );
		float pdf = lum / totalSum;

		return float( resolution.x * resolution.y ) * pdf * equirectDirectionPdf( direction );

	}
`;var Yo=`

	float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {

		return smoothstep( coneCosine, penumbraCosine, angleCosine );

	}

	float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {

		// based upon Frostbite 3 Moving to Physically-based Rendering
		// page 32, equation 26: E[window1]
		// https://seblagarde.files.wordpress.com/2015/07/course_notes_moving_frostbite_to_pbr_v32.pdf
		float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), EPSILON );

		if ( cutoffDistance > 0.0 ) {

			distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );

		}

		return distanceFalloff;

	}

	float getPhotometricAttenuation( sampler2DArray iesProfiles, int iesProfile, vec3 posToLight, vec3 lightDir, vec3 u, vec3 v ) {

		float cosTheta = dot( posToLight, lightDir );
		float angle = acos( cosTheta ) / PI;

		return texture2D( iesProfiles, vec3( angle, 0.0, iesProfile ) ).r;

	}

	struct LightRecord {

		float dist;
		vec3 direction;
		float pdf;
		vec3 emission;
		int type;

	};

	bool intersectLightAtIndex( sampler2D lights, vec3 rayOrigin, vec3 rayDirection, uint l, inout LightRecord lightRec ) {

		bool didHit = false;
		Light light = readLightInfo( lights, l );

		vec3 u = light.u;
		vec3 v = light.v;

		// check for backface
		vec3 normal = normalize( cross( u, v ) );
		if ( dot( normal, rayDirection ) > 0.0 ) {

			u *= 1.0 / dot( u, u );
			v *= 1.0 / dot( v, v );

			float dist;

			// MIS / light intersection is not supported for punctual lights.
			if(
				( light.type == RECT_AREA_LIGHT_TYPE && intersectsRectangle( light.position, normal, u, v, rayOrigin, rayDirection, dist ) ) ||
				( light.type == CIRC_AREA_LIGHT_TYPE && intersectsCircle( light.position, normal, u, v, rayOrigin, rayDirection, dist ) )
			) {

				float cosTheta = dot( rayDirection, normal );
				didHit = true;
				lightRec.dist = dist;
				lightRec.pdf = ( dist * dist ) / ( light.area * cosTheta );
				lightRec.emission = light.color * light.intensity;
				lightRec.direction = rayDirection;
				lightRec.type = light.type;

			}

		}

		return didHit;

	}

	LightRecord randomAreaLightSample( Light light, vec3 rayOrigin, vec2 ruv ) {

		vec3 randomPos;
		if( light.type == RECT_AREA_LIGHT_TYPE ) {

			// rectangular area light
			randomPos = light.position + light.u * ( ruv.x - 0.5 ) + light.v * ( ruv.y - 0.5 );

		} else if( light.type == CIRC_AREA_LIGHT_TYPE ) {

			// circular area light
			float r = 0.5 * sqrt( ruv.x );
			float theta = ruv.y * 2.0 * PI;
			float x = r * cos( theta );
			float y = r * sin( theta );

			randomPos = light.position + light.u * x + light.v * y;

		}

		vec3 toLight = randomPos - rayOrigin;
		float lightDistSq = dot( toLight, toLight );
		float dist = sqrt( lightDistSq );
		vec3 direction = toLight / dist;
		vec3 lightNormal = normalize( cross( light.u, light.v ) );

		LightRecord lightRec;
		lightRec.type = light.type;
		lightRec.emission = light.color * light.intensity;
		lightRec.dist = dist;
		lightRec.direction = direction;

		// TODO: the denominator is potentially zero
		lightRec.pdf = lightDistSq / ( light.area * dot( direction, lightNormal ) );

		return lightRec;

	}

	LightRecord randomSpotLightSample( Light light, sampler2DArray iesProfiles, vec3 rayOrigin, vec2 ruv ) {

		float radius = light.radius * sqrt( ruv.x );
		float theta = ruv.y * 2.0 * PI;
		float x = radius * cos( theta );
		float y = radius * sin( theta );

		vec3 u = light.u;
		vec3 v = light.v;
		vec3 normal = normalize( cross( u, v ) );

		float angle = acos( light.coneCos );
		float angleTan = tan( angle );
		float startDistance = light.radius / max( angleTan, EPSILON );

		vec3 randomPos = light.position - normal * startDistance + u * x + v * y;
		vec3 toLight = randomPos - rayOrigin;
		float lightDistSq = dot( toLight, toLight );
		float dist = sqrt( lightDistSq );

		vec3 direction = toLight / max( dist, EPSILON );
		float cosTheta = dot( direction, normal );

		float spotAttenuation = light.iesProfile != - 1 ?
			getPhotometricAttenuation( iesProfiles, light.iesProfile, direction, normal, u, v ) :
			getSpotAttenuation( light.coneCos, light.penumbraCos, cosTheta );

		float distanceAttenuation = getDistanceAttenuation( dist, light.distance, light.decay );
		LightRecord lightRec;
		lightRec.type = light.type;
		lightRec.dist = dist;
		lightRec.direction = direction;
		lightRec.emission = light.color * light.intensity * distanceAttenuation * spotAttenuation;
		lightRec.pdf = 1.0;

		return lightRec;

	}

	LightRecord randomLightSample( sampler2D lights, sampler2DArray iesProfiles, uint lightCount, vec3 rayOrigin, vec3 ruv ) {

		LightRecord result;

		// pick a random light
		uint l = uint( ruv.x * float( lightCount ) );
		Light light = readLightInfo( lights, l );

		if ( light.type == SPOT_LIGHT_TYPE ) {

			result = randomSpotLightSample( light, iesProfiles, rayOrigin, ruv.yz );

		} else if ( light.type == POINT_LIGHT_TYPE ) {

			vec3 lightRay = light.u - rayOrigin;
			float lightDist = length( lightRay );
			float cutoffDistance = light.distance;
			float distanceFalloff = 1.0 / max( pow( lightDist, light.decay ), 0.01 );
			if ( cutoffDistance > 0.0 ) {

				distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDist / cutoffDistance ) ) );

			}

			LightRecord rec;
			rec.direction = normalize( lightRay );
			rec.dist = length( lightRay );
			rec.pdf = 1.0;
			rec.emission = light.color * light.intensity * distanceFalloff;
			rec.type = light.type;
			result = rec;

		} else if ( light.type == DIR_LIGHT_TYPE ) {

			LightRecord rec;
			rec.dist = 1e10;
			rec.direction = light.u;
			rec.pdf = 1.0;
			rec.emission = light.color * light.intensity;
			rec.type = light.type;

			result = rec;

		} else {

			// sample the light
			result = randomAreaLightSample( light, rayOrigin, ruv.yz );

		}

		return result;

	}

`;var Xo=`

	vec3 sampleHemisphere( vec3 n, vec2 uv ) {

		// https://www.rorydriscoll.com/2009/01/07/better-sampling/
		// https://graphics.pixar.com/library/OrthonormalB/paper.pdf
		float sign = n.z == 0.0 ? 1.0 : sign( n.z );
		float a = - 1.0 / ( sign + n.z );
		float b = n.x * n.y * a;
		vec3 b1 = vec3( 1.0 + sign * n.x * n.x * a, sign * b, - sign * n.x );
		vec3 b2 = vec3( b, sign + n.y * n.y * a, - n.y );

		float r = sqrt( uv.x );
		float theta = 2.0 * PI * uv.y;
		float x = r * cos( theta );
		float y = r * sin( theta );
		return x * b1 + y * b2 + sqrt( 1.0 - uv.x ) * n;

	}

	vec2 sampleTriangle( vec2 a, vec2 b, vec2 c, vec2 r ) {

		// get the edges of the triangle and the diagonal across the
		// center of the parallelogram
		vec2 e1 = a - b;
		vec2 e2 = c - b;
		vec2 diag = normalize( e1 + e2 );

		// pick the point in the parallelogram
		if ( r.x + r.y > 1.0 ) {

			r = vec2( 1.0 ) - r;

		}

		return e1 * r.x + e2 * r.y;

	}

	vec2 sampleCircle( vec2 uv ) {

		float angle = 2.0 * PI * uv.x;
		float radius = sqrt( uv.y );
		return vec2( cos( angle ), sin( angle ) ) * radius;

	}

	vec3 sampleSphere( vec2 uv ) {

		float u = ( uv.x - 0.5 ) * 2.0;
		float t = uv.y * PI * 2.0;
		float f = sqrt( 1.0 - u * u );

		return vec3( f * cos( t ), f * sin( t ), u );

	}

	vec2 sampleRegularPolygon( int sides, vec3 uvw ) {

		sides = max( sides, 3 );

		vec3 r = uvw;
		float anglePerSegment = 2.0 * PI / float( sides );
		float segment = floor( float( sides ) * r.x );

		float angle1 = anglePerSegment * segment;
		float angle2 = angle1 + anglePerSegment;
		vec2 a = vec2( sin( angle1 ), cos( angle1 ) );
		vec2 b = vec2( 0.0, 0.0 );
		vec2 c = vec2( sin( angle2 ), cos( angle2 ) );

		return sampleTriangle( a, b, c, r.yz );

	}

	// samples an aperture shape with the given number of sides. 0 means circle
	vec2 sampleAperture( int blades, vec3 uvw ) {

		return blades == 0 ?
			sampleCircle( uvw.xy ) :
			sampleRegularPolygon( blades, uvw );

	}


`;var Qo=`

	bool totalInternalReflection( float cosTheta, float eta ) {

		float sinTheta = sqrt( 1.0 - cosTheta * cosTheta );
		return eta * sinTheta > 1.0;

	}

	// https://google.github.io/filament/Filament.md.html#materialsystem/diffusebrdf
	float schlickFresnel( float cosine, float f0 ) {

		return f0 + ( 1.0 - f0 ) * pow( 1.0 - cosine, 5.0 );

	}

	vec3 schlickFresnel( float cosine, vec3 f0 ) {

		return f0 + ( 1.0 - f0 ) * pow( 1.0 - cosine, 5.0 );

	}

	vec3 schlickFresnel( float cosine, vec3 f0, vec3 f90 ) {

		return f0 + ( f90 - f0 ) * pow( 1.0 - cosine, 5.0 );

	}

	float dielectricFresnel( float cosThetaI, float eta ) {

		// https://schuttejoe.github.io/post/disneybsdf/
		float ni = eta;
		float nt = 1.0;

		// Check for total internal reflection
		float sinThetaISq = 1.0f - cosThetaI * cosThetaI;
		float sinThetaTSq = eta * eta * sinThetaISq;
		if( sinThetaTSq >= 1.0 ) {

			return 1.0;

		}

		float sinThetaT = sqrt( sinThetaTSq );

		float cosThetaT = sqrt( max( 0.0, 1.0f - sinThetaT * sinThetaT ) );
		float rParallel = ( ( nt * cosThetaI ) - ( ni * cosThetaT ) ) / ( ( nt * cosThetaI ) + ( ni * cosThetaT ) );
		float rPerpendicular = ( ( ni * cosThetaI ) - ( nt * cosThetaT ) ) / ( ( ni * cosThetaI ) + ( nt * cosThetaT ) );
		return ( rParallel * rParallel + rPerpendicular * rPerpendicular ) / 2.0;

	}

	// https://raytracing.github.io/books/RayTracingInOneWeekend.html#dielectrics/schlickapproximation
	float iorRatioToF0( float eta ) {

		return pow( ( 1.0 - eta ) / ( 1.0 + eta ), 2.0 );

	}

	vec3 evaluateFresnel( float cosTheta, float eta, vec3 f0, vec3 f90 ) {

		if ( totalInternalReflection( cosTheta, eta ) ) {

			return f90;

		}

		return schlickFresnel( cosTheta, f0, f90 );

	}

	// TODO: disney fresnel was removed and replaced with this fresnel function to better align with
	// the glTF but is causing blown out pixels. Should be revisited
	// float evaluateFresnelWeight( float cosTheta, float eta, float f0 ) {

	// 	if ( totalInternalReflection( cosTheta, eta ) ) {

	// 		return 1.0;

	// 	}

	// 	return schlickFresnel( cosTheta, f0 );

	// }

	// https://schuttejoe.github.io/post/disneybsdf/
	float disneyFresnel( vec3 wo, vec3 wi, vec3 wh, float f0, float eta, float metalness ) {

		float dotHV = dot( wo, wh );
		if ( totalInternalReflection( dotHV, eta ) ) {

			return 1.0;

		}

		float dotHL = dot( wi, wh );
		float dielectricFresnel = dielectricFresnel( abs( dotHV ), eta );
		float metallicFresnel = schlickFresnel( dotHL, f0 );

		return mix( dielectricFresnel, metallicFresnel, metalness );

	}

`;var Ko=`

	// Fast arccos approximation used to remove banding artifacts caused by numerical errors in acos.
	// This is a cubic Lagrange interpolating polynomial for x = [-1, -1/2, 0, 1/2, 1].
	// For more information see: https://github.com/gkjohnson/three-gpu-pathtracer/pull/171#issuecomment-1152275248
	float acosApprox( float x ) {

		x = clamp( x, -1.0, 1.0 );
		return ( - 0.69813170079773212 * x * x - 0.87266462599716477 ) * x + 1.5707963267948966;

	}

	// An acos with input values bound to the range [-1, 1].
	float acosSafe( float x ) {

		return acos( clamp( x, -1.0, 1.0 ) );

	}

	float saturateCos( float val ) {

		return clamp( val, 0.001, 1.0 );

	}

	float square( float t ) {

		return t * t;

	}

	vec2 square( vec2 t ) {

		return t * t;

	}

	vec3 square( vec3 t ) {

		return t * t;

	}

	vec4 square( vec4 t ) {

		return t * t;

	}

	vec2 rotateVector( vec2 v, float t ) {

		float ac = cos( t );
		float as = sin( t );
		return vec2(
			v.x * ac - v.y * as,
			v.x * as + v.y * ac
		);

	}

	// forms a basis with the normal vector as Z
	mat3 getBasisFromNormal( vec3 normal ) {

		vec3 other;
		if ( abs( normal.x ) > 0.5 ) {

			other = vec3( 0.0, 1.0, 0.0 );

		} else {

			other = vec3( 1.0, 0.0, 0.0 );

		}

		vec3 ortho = normalize( cross( normal, other ) );
		vec3 ortho2 = normalize( cross( normal, ortho ) );
		return mat3( ortho2, ortho, normal );

	}

`;var Zo=`

	// Finds the point where the ray intersects the plane defined by u and v and checks if this point
	// falls in the bounds of the rectangle on that same plane.
	// Plane intersection: https://lousodrome.net/blog/light/2020/07/03/intersection-of-a-ray-and-a-plane/
	bool intersectsRectangle( vec3 center, vec3 normal, vec3 u, vec3 v, vec3 rayOrigin, vec3 rayDirection, inout float dist ) {

		float t = dot( center - rayOrigin, normal ) / dot( rayDirection, normal );

		if ( t > EPSILON ) {

			vec3 p = rayOrigin + rayDirection * t;
			vec3 vi = p - center;

			// check if p falls inside the rectangle
			float a1 = dot( u, vi );
			if ( abs( a1 ) <= 0.5 ) {

				float a2 = dot( v, vi );
				if ( abs( a2 ) <= 0.5 ) {

					dist = t;
					return true;

				}

			}

		}

		return false;

	}

	// Finds the point where the ray intersects the plane defined by u and v and checks if this point
	// falls in the bounds of the circle on that same plane. See above URL for a description of the plane intersection algorithm.
	bool intersectsCircle( vec3 position, vec3 normal, vec3 u, vec3 v, vec3 rayOrigin, vec3 rayDirection, inout float dist ) {

		float t = dot( position - rayOrigin, normal ) / dot( rayDirection, normal );

		if ( t > EPSILON ) {

			vec3 hit = rayOrigin + rayDirection * t;
			vec3 vi = hit - position;

			float a1 = dot( u, vi );
			float a2 = dot( v, vi );

			if( length( vec2( a1, a2 ) ) <= 0.5 ) {

				dist = t;
				return true;

			}

		}

		return false;

	}

`;var Jo=`

	// add texel fetch functions for texture arrays
	vec4 texelFetch1D( sampler2DArray tex, int layer, uint index ) {

		uint width = uint( textureSize( tex, 0 ).x );
		uvec2 uv;
		uv.x = index % width;
		uv.y = index / width;

		return texelFetch( tex, ivec3( uv, layer ), 0 );

	}

	vec4 textureSampleBarycoord( sampler2DArray tex, int layer, vec3 barycoord, uvec3 faceIndices ) {

		return
			barycoord.x * texelFetch1D( tex, layer, faceIndices.x ) +
			barycoord.y * texelFetch1D( tex, layer, faceIndices.y ) +
			barycoord.z * texelFetch1D( tex, layer, faceIndices.z );

	}

`;var gr=`

	// TODO: possibly this should be renamed something related to material or path tracing logic

	#ifndef RAY_OFFSET
	#define RAY_OFFSET 1e-4
	#endif

	// adjust the hit point by the surface normal by a factor of some offset and the
	// maximum component-wise value of the current point to accommodate floating point
	// error as values increase.
	vec3 stepRayOrigin( vec3 rayOrigin, vec3 rayDirection, vec3 offset, float dist ) {

		vec3 point = rayOrigin + rayDirection * dist;
		vec3 absPoint = abs( point );
		float maxPoint = max( absPoint.x, max( absPoint.y, absPoint.z ) );
		return point + offset * ( maxPoint + 1.0 ) * RAY_OFFSET;

	}

	// https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_materials_volume/README.md#attenuation
	vec3 transmissionAttenuation( float dist, vec3 attColor, float attDist ) {

		vec3 ot = - log( attColor ) / attDist;
		return exp( - ot * dist );

	}

	vec3 getHalfVector( vec3 wi, vec3 wo, float eta ) {

		// get the half vector - assuming if the light incident vector is on the other side
		// of the that it's transmissive.
		vec3 h;
		if ( wi.z > 0.0 ) {

			h = normalize( wi + wo );

		} else {

			// Scale by the ior ratio to retrieve the appropriate half vector
			// From Section 2.2 on computing the transmission half vector:
			// https://blog.selfshadow.com/publications/s2015-shading-course/burley/s2015_pbs_disney_bsdf_notes.pdf
			h = normalize( wi + wo * eta );

		}

		h *= sign( h.z );
		return h;

	}

	vec3 getHalfVector( vec3 a, vec3 b ) {

		return normalize( a + b );

	}

	// The discrepancy between interpolated surface normal and geometry normal can cause issues when a ray
	// is cast that is on the top side of the geometry normal plane but below the surface normal plane. If
	// we find a ray like that we ignore it to avoid artifacts.
	// This function returns if the direction is on the same side of both planes.
	bool isDirectionValid( vec3 direction, vec3 surfaceNormal, vec3 geometryNormal ) {

		bool aboveSurfaceNormal = dot( direction, surfaceNormal ) > 0.0;
		bool aboveGeometryNormal = dot( direction, geometryNormal ) > 0.0;
		return aboveSurfaceNormal == aboveGeometryNormal;

	}

	// ray sampling x and z are swapped to align with expected background view
	vec2 equirectDirectionToUv( vec3 direction ) {

		// from Spherical.setFromCartesianCoords
		vec2 uv = vec2( atan( direction.z, direction.x ), acos( direction.y ) );
		uv /= vec2( 2.0 * PI, PI );

		// apply adjustments to get values in range [0, 1] and y right side up
		uv.x += 0.5;
		uv.y = 1.0 - uv.y;
		return uv;

	}

	vec3 equirectUvToDirection( vec2 uv ) {

		// undo above adjustments
		uv.x -= 0.5;
		uv.y = 1.0 - uv.y;

		// from Vector3.setFromSphericalCoords
		float theta = uv.x * 2.0 * PI;
		float phi = uv.y * PI;

		float sinPhi = sin( phi );

		return vec3( sinPhi * cos( theta ), cos( phi ), sinPhi * sin( theta ) );

	}

	// power heuristic for multiple importance sampling
	float misHeuristic( float a, float b ) {

		float aa = a * a;
		float bb = b * b;
		return aa / ( aa + bb );

	}

	// tentFilter from Peter Shirley's 'Realistic Ray Tracing (2nd Edition)' book, pg. 60
	// erichlof/THREE.js-PathTracing-Renderer/
	float tentFilter( float x ) {

		return x < 0.5 ? sqrt( 2.0 * x ) - 1.0 : 1.0 - sqrt( 2.0 - ( 2.0 * x ) );

	}
`;var _s=`

	// https://www.shadertoy.com/view/wltcRS
	uvec4 WHITE_NOISE_SEED;

	void rng_initialize( vec2 p, int frame ) {

		// white noise seed
		WHITE_NOISE_SEED = uvec4( p, uint( frame ), uint( p.x ) + uint( p.y ) );

	}

	// https://www.pcg-random.org/
	void pcg4d( inout uvec4 v ) {

		v = v * 1664525u + 1013904223u;
		v.x += v.y * v.w;
		v.y += v.z * v.x;
		v.z += v.x * v.y;
		v.w += v.y * v.z;
		v = v ^ ( v >> 16u );
		v.x += v.y*v.w;
		v.y += v.z*v.x;
		v.z += v.x*v.y;
		v.w += v.y*v.z;

	}

	// returns [ 0, 1 ]
	float pcgRand() {

		pcg4d( WHITE_NOISE_SEED );
		return float( WHITE_NOISE_SEED.x ) / float( 0xffffffffu );

	}

	vec2 pcgRand2() {

		pcg4d( WHITE_NOISE_SEED );
		return vec2( WHITE_NOISE_SEED.xy ) / float(0xffffffffu);

	}

	vec3 pcgRand3() {

		pcg4d( WHITE_NOISE_SEED );
		return vec3( WHITE_NOISE_SEED.xyz ) / float( 0xffffffffu );

	}

	vec4 pcgRand4() {

		pcg4d( WHITE_NOISE_SEED );
		return vec4( WHITE_NOISE_SEED ) / float( 0xffffffffu );

	}
`;var ea=`

	uniform sampler2D stratifiedTexture;
	uniform sampler2D stratifiedOffsetTexture;

	uint sobolPixelIndex = 0u;
	uint sobolPathIndex = 0u;
	uint sobolBounceIndex = 0u;
	vec4 pixelSeed = vec4( 0 );

	vec4 rand4( int v ) {

		ivec2 uv = ivec2( v, sobolBounceIndex );
		vec4 stratifiedSample = texelFetch( stratifiedTexture, uv, 0 );
		return fract( stratifiedSample + pixelSeed.r ); // blue noise + stratified samples

	}

	vec3 rand3( int v ) {

		return rand4( v ).xyz;

	}

	vec2 rand2( int v ) {

		return rand4( v ).xy;

	}

	float rand( int v ) {

		return rand4( v ).x;

	}

	void rng_initialize( vec2 screenCoord, int frame ) {

		// tile the small noise texture across the entire screen
		ivec2 noiseSize = ivec2( textureSize( stratifiedOffsetTexture, 0 ) );
		ivec2 pixel = ivec2( screenCoord.xy ) % noiseSize;
		vec2 pixelWidth = 1.0 / vec2( noiseSize );
		vec2 uv = vec2( pixel ) * pixelWidth + pixelWidth * 0.5;

		// note that using "texelFetch" here seems to break Android for some reason
		pixelSeed = texture( stratifiedOffsetTexture, uv );

	}

`;var ta=`

	// diffuse
	float diffuseEval( vec3 wo, vec3 wi, vec3 wh, SurfaceRecord surf, inout vec3 color ) {

		// https://schuttejoe.github.io/post/disneybsdf/
		float fl = schlickFresnel( wi.z, 0.0 );
		float fv = schlickFresnel( wo.z, 0.0 );

		float metalFactor = ( 1.0 - surf.metalness );
		float transFactor = ( 1.0 - surf.transmission );
		float rr = 0.5 + 2.0 * surf.roughness * fl * fl;
		float retro = rr * ( fl + fv + fl * fv * ( rr - 1.0f ) );
		float lambert = ( 1.0f - 0.5f * fl ) * ( 1.0f - 0.5f * fv );

		// TODO: subsurface approx?

		// float F = evaluateFresnelWeight( dot( wo, wh ), surf.eta, surf.f0 );
		float F = disneyFresnel( wo, wi, wh, surf.f0, surf.eta, surf.metalness );
		color = ( 1.0 - F ) * transFactor * metalFactor * wi.z * surf.color * ( retro + lambert ) / PI;

		return wi.z / PI;

	}

	vec3 diffuseDirection( vec3 wo, SurfaceRecord surf ) {

		vec3 lightDirection = sampleSphere( rand2( 11 ) );
		lightDirection.z += 1.0;
		lightDirection = normalize( lightDirection );

		return lightDirection;

	}

	// specular
	float specularEval( vec3 wo, vec3 wi, vec3 wh, SurfaceRecord surf, inout vec3 color ) {

		// if roughness is set to 0 then D === NaN which results in black pixels
		float metalness = surf.metalness;
		float roughness = surf.filteredRoughness;

		float eta = surf.eta;
		float f0 = surf.f0;

		vec3 f0Color = mix( f0 * surf.specularColor * surf.specularIntensity, surf.color, surf.metalness );
		vec3 f90Color = vec3( mix( surf.specularIntensity, 1.0, surf.metalness ) );
		vec3 F = evaluateFresnel( dot( wo, wh ), eta, f0Color, f90Color );

		vec3 iridescenceF = evalIridescence( 1.0, surf.iridescenceIor, dot( wi, wh ), surf.iridescenceThickness, f0Color );
		F = mix( F, iridescenceF,  surf.iridescence );

		// PDF
		// See 14.1.1 Microfacet BxDFs in https://www.pbr-book.org/
		float incidentTheta = acos( wo.z );
		float G = ggxShadowMaskG2( wi, wo, roughness );
		float D = ggxDistribution( wh, roughness );
		float G1 = ggxShadowMaskG1( incidentTheta, roughness );
		float ggxPdf = D * G1 * max( 0.0, abs( dot( wo, wh ) ) ) / abs ( wo.z );

		color = wi.z * F * G * D / ( 4.0 * abs( wi.z * wo.z ) );
		return ggxPdf / ( 4.0 * dot( wo, wh ) );

	}

	vec3 specularDirection( vec3 wo, SurfaceRecord surf ) {

		// sample ggx vndf distribution which gives a new normal
		float roughness = surf.filteredRoughness;
		vec3 halfVector = ggxDirection(
			wo,
			vec2( roughness ),
			rand2( 12 )
		);

		// apply to new ray by reflecting off the new normal
		return - reflect( wo, halfVector );

	}


	// transmission
	/*
	float transmissionEval( vec3 wo, vec3 wi, vec3 wh, SurfaceRecord surf, inout vec3 color ) {

		// See section 4.2 in https://www.cs.cornell.edu/~srm/publications/EGSR07-btdf.pdf

		float filteredRoughness = surf.filteredRoughness;
		float eta = surf.eta;
		bool frontFace = surf.frontFace;
		bool thinFilm = surf.thinFilm;

		color = surf.transmission * surf.color;

		float denom = pow( eta * dot( wi, wh ) + dot( wo, wh ), 2.0 );
		return ggxPDF( wo, wh, filteredRoughness ) / denom;

	}

	vec3 transmissionDirection( vec3 wo, SurfaceRecord surf ) {

		float filteredRoughness = surf.filteredRoughness;
		float eta = surf.eta;
		bool frontFace = surf.frontFace;

		// sample ggx vndf distribution which gives a new normal
		vec3 halfVector = ggxDirection(
			wo,
			vec2( filteredRoughness ),
			rand2( 13 )
		);

		vec3 lightDirection = refract( normalize( - wo ), halfVector, eta );
		if ( surf.thinFilm ) {

			lightDirection = - refract( normalize( - lightDirection ), - vec3( 0.0, 0.0, 1.0 ), 1.0 / eta );

		}

		return normalize( lightDirection );

	}
	*/

	// TODO: This is just using a basic cosine-weighted specular distribution with an
	// incorrect PDF value at the moment. Update it to correctly use a GGX distribution
	float transmissionEval( vec3 wo, vec3 wi, vec3 wh, SurfaceRecord surf, inout vec3 color ) {

		color = surf.transmission * surf.color;

		// PDF
		// float F = evaluateFresnelWeight( dot( wo, wh ), surf.eta, surf.f0 );
		// float F = disneyFresnel( wo, wi, wh, surf.f0, surf.eta, surf.metalness );
		// if ( F >= 1.0 ) {

		// 	return 0.0;

		// }

		// return 1.0 / ( 1.0 - F );

		// reverted to previous to transmission. The above was causing black pixels
		float eta = surf.eta;
		float f0 = surf.f0;
		float cosTheta = min( wo.z, 1.0 );
		float sinTheta = sqrt( 1.0 - cosTheta * cosTheta );
		float reflectance = schlickFresnel( cosTheta, f0 );
		bool cannotRefract = eta * sinTheta > 1.0;
		if ( cannotRefract ) {

			return 0.0;

		}

		return 1.0 / ( 1.0 - reflectance );

	}

	vec3 transmissionDirection( vec3 wo, SurfaceRecord surf ) {

		float roughness = surf.filteredRoughness;
		float eta = surf.eta;
		vec3 halfVector = normalize( vec3( 0.0, 0.0, 1.0 ) + sampleSphere( rand2( 13 ) ) * roughness );
		vec3 lightDirection = refract( normalize( - wo ), halfVector, eta );

		if ( surf.thinFilm ) {

			lightDirection = - refract( normalize( - lightDirection ), - vec3( 0.0, 0.0, 1.0 ), 1.0 / eta );

		}
		return normalize( lightDirection );

	}

	// clearcoat
	float clearcoatEval( vec3 wo, vec3 wi, vec3 wh, SurfaceRecord surf, inout vec3 color ) {

		float ior = 1.5;
		float f0 = iorRatioToF0( ior );
		bool frontFace = surf.frontFace;
		float roughness = surf.filteredClearcoatRoughness;

		float eta = frontFace ? 1.0 / ior : ior;
		float G = ggxShadowMaskG2( wi, wo, roughness );
		float D = ggxDistribution( wh, roughness );
		float F = schlickFresnel( dot( wi, wh ), f0 );

		float fClearcoat = F * D * G / ( 4.0 * abs( wi.z * wo.z ) );
		color = color * ( 1.0 - surf.clearcoat * F ) + fClearcoat * surf.clearcoat * wi.z;

		// PDF
		// See equation (27) in http://jcgt.org/published/0003/02/03/
		return ggxPDF( wo, wh, roughness ) / ( 4.0 * dot( wi, wh ) );

	}

	vec3 clearcoatDirection( vec3 wo, SurfaceRecord surf ) {

		// sample ggx vndf distribution which gives a new normal
		float roughness = surf.filteredClearcoatRoughness;
		vec3 halfVector = ggxDirection(
			wo,
			vec2( roughness ),
			rand2( 14 )
		);

		// apply to new ray by reflecting off the new normal
		return - reflect( wo, halfVector );

	}

	// sheen
	vec3 sheenColor( vec3 wo, vec3 wi, vec3 wh, SurfaceRecord surf ) {

		float cosThetaO = saturateCos( wo.z );
		float cosThetaI = saturateCos( wi.z );
		float cosThetaH = wh.z;

		float D = velvetD( cosThetaH, surf.sheenRoughness );
		float G = velvetG( cosThetaO, cosThetaI, surf.sheenRoughness );

		// See equation (1) in http://www.aconty.com/pdf/s2017_pbs_imageworks_sheen.pdf
		vec3 color = surf.sheenColor;
		color *= D * G / ( 4.0 * abs( cosThetaO * cosThetaI ) );
		color *= wi.z;

		return color;

	}

	// bsdf
	void getLobeWeights(
		vec3 wo, vec3 wi, vec3 wh, vec3 clearcoatWo, SurfaceRecord surf,
		inout float diffuseWeight, inout float specularWeight, inout float transmissionWeight, inout float clearcoatWeight
	) {

		float metalness = surf.metalness;
		float transmission = surf.transmission;
		// float fEstimate = evaluateFresnelWeight( dot( wo, wh ), surf.eta, surf.f0 );
		float fEstimate = disneyFresnel( wo, wi, wh, surf.f0, surf.eta, surf.metalness );

		float transSpecularProb = mix( max( 0.25, fEstimate ), 1.0, metalness );
		float diffSpecularProb = 0.5 + 0.5 * metalness;

		diffuseWeight = ( 1.0 - transmission ) * ( 1.0 - diffSpecularProb );
		specularWeight = transmission * transSpecularProb + ( 1.0 - transmission ) * diffSpecularProb;
		transmissionWeight = transmission * ( 1.0 - transSpecularProb );
		clearcoatWeight = surf.clearcoat * schlickFresnel( clearcoatWo.z, 0.04 );

		float totalWeight = diffuseWeight + specularWeight + transmissionWeight + clearcoatWeight;
		diffuseWeight /= totalWeight;
		specularWeight /= totalWeight;
		transmissionWeight /= totalWeight;
		clearcoatWeight /= totalWeight;
	}

	float bsdfEval(
		vec3 wo, vec3 clearcoatWo, vec3 wi, vec3 clearcoatWi, SurfaceRecord surf,
		float diffuseWeight, float specularWeight, float transmissionWeight, float clearcoatWeight, inout float specularPdf, inout vec3 color
	) {

		float metalness = surf.metalness;
		float transmission = surf.transmission;

		float spdf = 0.0;
		float dpdf = 0.0;
		float tpdf = 0.0;
		float cpdf = 0.0;
		color = vec3( 0.0 );

		vec3 halfVector = getHalfVector( wi, wo, surf.eta );

		// diffuse
		if ( diffuseWeight > 0.0 && wi.z > 0.0 ) {

			dpdf = diffuseEval( wo, wi, halfVector, surf, color );
			color *= 1.0 - surf.transmission;

		}

		// ggx specular
		if ( specularWeight > 0.0 && wi.z > 0.0 ) {

			vec3 outColor;
			spdf = specularEval( wo, wi, getHalfVector( wi, wo ), surf, outColor );
			color += outColor;

		}

		// transmission
		if ( transmissionWeight > 0.0 && wi.z < 0.0 ) {

			tpdf = transmissionEval( wo, wi, halfVector, surf, color );

		}

		// sheen
		color *= mix( 1.0, sheenAlbedoScaling( wo, wi, surf ), surf.sheen );
		color += sheenColor( wo, wi, halfVector, surf ) * surf.sheen;

		// clearcoat
		if ( clearcoatWi.z >= 0.0 && clearcoatWeight > 0.0 ) {

			vec3 clearcoatHalfVector = getHalfVector( clearcoatWo, clearcoatWi );
			cpdf = clearcoatEval( clearcoatWo, clearcoatWi, clearcoatHalfVector, surf, color );

		}

		float pdf =
			dpdf * diffuseWeight
			+ spdf * specularWeight
			+ tpdf * transmissionWeight
			+ cpdf * clearcoatWeight;

		// retrieve specular rays for the shadows flag
		specularPdf = spdf * specularWeight + cpdf * clearcoatWeight;

		return pdf;

	}

	float bsdfResult( vec3 worldWo, vec3 worldWi, SurfaceRecord surf, inout vec3 color ) {

		if ( surf.volumeParticle ) {

			color = surf.color / ( 4.0 * PI );
			return 1.0 / ( 4.0 * PI );

		}

		vec3 wo = normalize( surf.normalInvBasis * worldWo );
		vec3 wi = normalize( surf.normalInvBasis * worldWi );

		vec3 clearcoatWo = normalize( surf.clearcoatInvBasis * worldWo );
		vec3 clearcoatWi = normalize( surf.clearcoatInvBasis * worldWi );

		vec3 wh = getHalfVector( wo, wi, surf.eta );
		float diffuseWeight;
		float specularWeight;
		float transmissionWeight;
		float clearcoatWeight;
		getLobeWeights( wo, wi, wh, clearcoatWo, surf, diffuseWeight, specularWeight, transmissionWeight, clearcoatWeight );

		float specularPdf;
		return bsdfEval( wo, clearcoatWo, wi, clearcoatWi, surf, diffuseWeight, specularWeight, transmissionWeight, clearcoatWeight, specularPdf, color );

	}

	ScatterRecord bsdfSample( vec3 worldWo, SurfaceRecord surf ) {

		if ( surf.volumeParticle ) {

			ScatterRecord sampleRec;
			sampleRec.specularPdf = 0.0;
			sampleRec.pdf = 1.0 / ( 4.0 * PI );
			sampleRec.direction = sampleSphere( rand2( 16 ) );
			sampleRec.color = surf.color / ( 4.0 * PI );
			return sampleRec;

		}

		vec3 wo = normalize( surf.normalInvBasis * worldWo );
		vec3 clearcoatWo = normalize( surf.clearcoatInvBasis * worldWo );
		mat3 normalBasis = surf.normalBasis;
		mat3 invBasis = surf.normalInvBasis;
		mat3 clearcoatNormalBasis = surf.clearcoatBasis;
		mat3 clearcoatInvBasis = surf.clearcoatInvBasis;

		float diffuseWeight;
		float specularWeight;
		float transmissionWeight;
		float clearcoatWeight;
		// using normal and basically-reflected ray since we don't have proper half vector here
		getLobeWeights( wo, wo, vec3( 0, 0, 1 ), clearcoatWo, surf, diffuseWeight, specularWeight, transmissionWeight, clearcoatWeight );

		float pdf[4];
		pdf[0] = diffuseWeight;
		pdf[1] = specularWeight;
		pdf[2] = transmissionWeight;
		pdf[3] = clearcoatWeight;

		float cdf[4];
		cdf[0] = pdf[0];
		cdf[1] = pdf[1] + cdf[0];
		cdf[2] = pdf[2] + cdf[1];
		cdf[3] = pdf[3] + cdf[2];

		if( cdf[3] != 0.0 ) {

			float invMaxCdf = 1.0 / cdf[3];
			cdf[0] *= invMaxCdf;
			cdf[1] *= invMaxCdf;
			cdf[2] *= invMaxCdf;
			cdf[3] *= invMaxCdf;

		} else {

			cdf[0] = 1.0;
			cdf[1] = 0.0;
			cdf[2] = 0.0;
			cdf[3] = 0.0;

		}

		vec3 wi;
		vec3 clearcoatWi;

		float r = rand( 15 );
		if ( r <= cdf[0] ) { // diffuse

			wi = diffuseDirection( wo, surf );
			clearcoatWi = normalize( clearcoatInvBasis * normalize( normalBasis * wi ) );

		} else if ( r <= cdf[1] ) { // specular

			wi = specularDirection( wo, surf );
			clearcoatWi = normalize( clearcoatInvBasis * normalize( normalBasis * wi ) );

		} else if ( r <= cdf[2] ) { // transmission / refraction

			wi = transmissionDirection( wo, surf );
			clearcoatWi = normalize( clearcoatInvBasis * normalize( normalBasis * wi ) );

		} else if ( r <= cdf[3] ) { // clearcoat

			clearcoatWi = clearcoatDirection( clearcoatWo, surf );
			wi = normalize( invBasis * normalize( clearcoatNormalBasis * clearcoatWi ) );

		}

		ScatterRecord result;
		result.pdf = bsdfEval( wo, clearcoatWo, wi, clearcoatWi, surf, diffuseWeight, specularWeight, transmissionWeight, clearcoatWeight, result.specularPdf, result.color );
		result.direction = normalize( surf.normalBasis * wi );

		return result;

	}

`;var ia=`

	// returns the hit distance given the material density
	float intersectFogVolume( Material material, float u ) {

		// https://raytracing.github.io/books/RayTracingTheNextWeek.html#volumes/constantdensitymediums
		return material.opacity == 0.0 ? INFINITY : ( - 1.0 / material.opacity ) * log( u );

	}

	ScatterRecord sampleFogVolume( SurfaceRecord surf, vec2 uv ) {

		ScatterRecord sampleRec;
		sampleRec.specularPdf = 0.0;
		sampleRec.pdf = 1.0 / ( 2.0 * PI );
		sampleRec.direction = sampleSphere( uv );
		sampleRec.color = surf.color;
		return sampleRec;

	}

`;var ra=`

	// The GGX functions provide sampling and distribution information for normals as output so
	// in order to get probability of scatter direction the half vector must be computed and provided.
	// [0] https://www.cs.cornell.edu/~srm/publications/EGSR07-btdf.pdf
	// [1] https://hal.archives-ouvertes.fr/hal-01509746/document
	// [2] http://jcgt.org/published/0007/04/01/
	// [4] http://jcgt.org/published/0003/02/03/

	// trowbridge-reitz === GGX === GTR

	vec3 ggxDirection( vec3 incidentDir, vec2 roughness, vec2 uv ) {

		// TODO: try GGXVNDF implementation from reference [2], here. Needs to update ggxDistribution
		// function below, as well

		// Implementation from reference [1]
		// stretch view
		vec3 V = normalize( vec3( roughness * incidentDir.xy, incidentDir.z ) );

		// orthonormal basis
		vec3 T1 = ( V.z < 0.9999 ) ? normalize( cross( V, vec3( 0.0, 0.0, 1.0 ) ) ) : vec3( 1.0, 0.0, 0.0 );
		vec3 T2 = cross( T1, V );

		// sample point with polar coordinates (r, phi)
		float a = 1.0 / ( 1.0 + V.z );
		float r = sqrt( uv.x );
		float phi = ( uv.y < a ) ? uv.y / a * PI : PI + ( uv.y - a ) / ( 1.0 - a ) * PI;
		float P1 = r * cos( phi );
		float P2 = r * sin( phi ) * ( ( uv.y < a ) ? 1.0 : V.z );

		// compute normal
		vec3 N = P1 * T1 + P2 * T2 + V * sqrt( max( 0.0, 1.0 - P1 * P1 - P2 * P2 ) );

		// unstretch
		N = normalize( vec3( roughness * N.xy, max( 0.0, N.z ) ) );

		return N;

	}

	// Below are PDF and related functions for use in a Monte Carlo path tracer
	// as specified in Appendix B of the following paper
	// See equation (34) from reference [0]
	float ggxLamda( float theta, float roughness ) {

		float tanTheta = tan( theta );
		float tanTheta2 = tanTheta * tanTheta;
		float alpha2 = roughness * roughness;

		float numerator = - 1.0 + sqrt( 1.0 + alpha2 * tanTheta2 );
		return numerator / 2.0;

	}

	// See equation (34) from reference [0]
	float ggxShadowMaskG1( float theta, float roughness ) {

		return 1.0 / ( 1.0 + ggxLamda( theta, roughness ) );

	}

	// See equation (125) from reference [4]
	float ggxShadowMaskG2( vec3 wi, vec3 wo, float roughness ) {

		float incidentTheta = acos( wi.z );
		float scatterTheta = acos( wo.z );
		return 1.0 / ( 1.0 + ggxLamda( incidentTheta, roughness ) + ggxLamda( scatterTheta, roughness ) );

	}

	// See equation (33) from reference [0]
	float ggxDistribution( vec3 halfVector, float roughness ) {

		float a2 = roughness * roughness;
		a2 = max( EPSILON, a2 );
		float cosTheta = halfVector.z;
		float cosTheta4 = pow( cosTheta, 4.0 );

		if ( cosTheta == 0.0 ) return 0.0;

		float theta = acosSafe( halfVector.z );
		float tanTheta = tan( theta );
		float tanTheta2 = pow( tanTheta, 2.0 );

		float denom = PI * cosTheta4 * pow( a2 + tanTheta2, 2.0 );
		return ( a2 / denom );

	}

	// See equation (3) from reference [2]
	float ggxPDF( vec3 wi, vec3 halfVector, float roughness ) {

		float incidentTheta = acos( wi.z );
		float D = ggxDistribution( halfVector, roughness );
		float G1 = ggxShadowMaskG1( incidentTheta, roughness );

		return D * G1 * max( 0.0, dot( wi, halfVector ) ) / wi.z;

	}

`;var sa=`

	// XYZ to sRGB color space
	const mat3 XYZ_TO_REC709 = mat3(
		3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);

	vec3 fresnel0ToIor( vec3 fresnel0 ) {

		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );

	}

	// Conversion FO/IOR
	vec3 iorToFresnel0( vec3 transmittedIor, float incidentIor ) {

		return square( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );

	}

	// ior is a value between 1.0 and 3.0. 1.0 is air interface
	float iorToFresnel0( float transmittedIor, float incidentIor ) {

		return square( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ) );

	}

	// Fresnel equations for dielectric/dielectric interfaces. See https://belcour.github.io/blog/research/2017/05/01/brdf-thin-film.html
	vec3 evalSensitivity( float OPD, vec3 shift ) {

		float phase = 2.0 * PI * OPD * 1.0e-9;

		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );

		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - square( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * square( phase ) );
		xyz /= 1.0685e-7;

		vec3 srgb = XYZ_TO_REC709 * xyz;
		return srgb;

	}

	// See Section 4. Analytic Spectral Integration, A Practical Extension to Microfacet Theory for the Modeling of Varying Iridescence, https://hal.archives-ouvertes.fr/hal-01518344/document
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {

		vec3 I;

		// Force iridescenceIor -> outsideIOR when thinFilmThickness -> 0.0
		float iridescenceIor = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );

		// Evaluate the cosTheta on the base layer (Snell law)
		float sinTheta2Sq = square( outsideIOR / iridescenceIor ) * ( 1.0 - square( cosTheta1 ) );

		// Handle TIR:
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {

			return vec3( 1.0 );

		}

		float cosTheta2 = sqrt( cosTheta2Sq );

		// First interface
		float R0 = iorToFresnel0( iridescenceIor, outsideIOR );
		float R12 = schlickFresnel( cosTheta1, R0 );
		float R21 = R12;
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIor < outsideIOR ) {

			phi12 = PI;

		}

		float phi21 = PI - phi12;

		// Second interface
		vec3 baseIOR = fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) ); // guard against 1.0
		vec3 R1 = iorToFresnel0( baseIOR, iridescenceIor );
		vec3 R23 = schlickFresnel( cosTheta2, R1 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[0] < iridescenceIor ) {

			phi23[ 0 ] = PI;

		}

		if ( baseIOR[1] < iridescenceIor ) {

			phi23[ 1 ] = PI;

		}

		if ( baseIOR[2] < iridescenceIor ) {

			phi23[ 2 ] = PI;

		}

		// Phase shift
		float OPD = 2.0 * iridescenceIor * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;

		// Compound terms
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = square( T121 ) * R23 / ( vec3( 1.0 ) - R123 );

		// Reflectance term for m = 0 (DC term amplitude)
		vec3 C0 = R12 + Rs;
		I = C0;

		// Reflectance term for m > 0 (pairs of diracs)
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {

			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;

		}

		// Since out of gamut colors might be produced, negative color values are clamped to 0.
		return max( I, vec3( 0.0 ) );

	}

`;var na=`

	// See equation (2) in http://www.aconty.com/pdf/s2017_pbs_imageworks_sheen.pdf
	float velvetD( float cosThetaH, float roughness ) {

		float alpha = max( roughness, 0.07 );
		alpha = alpha * alpha;

		float invAlpha = 1.0 / alpha;

		float sqrCosThetaH = cosThetaH * cosThetaH;
		float sinThetaH = max( 1.0 - sqrCosThetaH, 0.001 );

		return ( 2.0 + invAlpha ) * pow( sinThetaH, 0.5 * invAlpha ) / ( 2.0 * PI );

	}

	float velvetParamsInterpolate( int i, float oneMinusAlphaSquared ) {

		const float p0[5] = float[5]( 25.3245, 3.32435, 0.16801, -1.27393, -4.85967 );
		const float p1[5] = float[5]( 21.5473, 3.82987, 0.19823, -1.97760, -4.32054 );

		return mix( p1[i], p0[i], oneMinusAlphaSquared );

	}

	float velvetL( float x, float alpha ) {

		float oneMinusAlpha = 1.0 - alpha;
		float oneMinusAlphaSquared = oneMinusAlpha * oneMinusAlpha;

		float a = velvetParamsInterpolate( 0, oneMinusAlphaSquared );
		float b = velvetParamsInterpolate( 1, oneMinusAlphaSquared );
		float c = velvetParamsInterpolate( 2, oneMinusAlphaSquared );
		float d = velvetParamsInterpolate( 3, oneMinusAlphaSquared );
		float e = velvetParamsInterpolate( 4, oneMinusAlphaSquared );

		return a / ( 1.0 + b * pow( abs( x ), c ) ) + d * x + e;

	}

	// See equation (3) in http://www.aconty.com/pdf/s2017_pbs_imageworks_sheen.pdf
	float velvetLambda( float cosTheta, float alpha ) {

		return abs( cosTheta ) < 0.5 ? exp( velvetL( cosTheta, alpha ) ) : exp( 2.0 * velvetL( 0.5, alpha ) - velvetL( 1.0 - cosTheta, alpha ) );

	}

	// See Section 3, Shadowing Term, in http://www.aconty.com/pdf/s2017_pbs_imageworks_sheen.pdf
	float velvetG( float cosThetaO, float cosThetaI, float roughness ) {

		float alpha = max( roughness, 0.07 );
		alpha = alpha * alpha;

		return 1.0 / ( 1.0 + velvetLambda( cosThetaO, alpha ) + velvetLambda( cosThetaI, alpha ) );

	}

	float directionalAlbedoSheen( float cosTheta, float alpha ) {

		cosTheta = saturate( cosTheta );

		float c = 1.0 - cosTheta;
		float c3 = c * c * c;

		return 0.65584461 * c3 + 1.0 / ( 4.16526551 + exp( -7.97291361 * sqrt( alpha ) + 6.33516894 ) );

	}

	float sheenAlbedoScaling( vec3 wo, vec3 wi, SurfaceRecord surf ) {

		float alpha = max( surf.sheenRoughness, 0.07 );
		alpha = alpha * alpha;

		float maxSheenColor = max( max( surf.sheenColor.r, surf.sheenColor.g ), surf.sheenColor.b );

		float eWo = directionalAlbedoSheen( saturateCos( wo.z ), alpha );
		float eWi = directionalAlbedoSheen( saturateCos( wi.z ), alpha );

		return min( 1.0 - maxSheenColor * eWo, 1.0 - maxSheenColor * eWi );

	}

	// See Section 5, Layering, in http://www.aconty.com/pdf/s2017_pbs_imageworks_sheen.pdf
	float sheenAlbedoScaling( vec3 wo, SurfaceRecord surf ) {

		float alpha = max( surf.sheenRoughness, 0.07 );
		alpha = alpha * alpha;

		float maxSheenColor = max( max( surf.sheenColor.r, surf.sheenColor.g ), surf.sheenColor.b );

		float eWo = directionalAlbedoSheen( saturateCos( wo.z ), alpha );

		return 1.0 - maxSheenColor * eWo;

	}

`;var oa=`

#ifndef FOG_CHECK_ITERATIONS
#define FOG_CHECK_ITERATIONS 30
#endif

// returns whether the given material is a fog material or not
bool isMaterialFogVolume( sampler2D materials, uint materialIndex ) {

	uint i = materialIndex * uint( MATERIAL_PIXELS );
	vec4 s14 = texelFetch1D( materials, i + 14u );
	return bool( int( s14.b ) & 4 );

}

// returns true if we're within the first fog volume we hit
bool bvhIntersectFogVolumeHit(
	vec3 rayOrigin, vec3 rayDirection,
	usampler2D materialIndexAttribute, sampler2D materials,
	inout Material material
) {

	material.fogVolume = false;

	for ( int i = 0; i < FOG_CHECK_ITERATIONS; i ++ ) {

		// find nearest hit
		uvec4 faceIndices = uvec4( 0u );
		vec3 faceNormal = vec3( 0.0, 0.0, 1.0 );
		vec3 barycoord = vec3( 0.0 );
		float side = 1.0;
		float dist = 0.0;
		bool hit = bvhIntersectFirstHit( bvh, rayOrigin, rayDirection, faceIndices, faceNormal, barycoord, side, dist );
		if ( hit ) {

			// if it's a fog volume return whether we hit the front or back face
			uint materialIndex = uTexelFetch1D( materialIndexAttribute, faceIndices.x ).r;
			if ( isMaterialFogVolume( materials, materialIndex ) ) {

				material = readMaterialInfo( materials, materialIndex );
				return side == - 1.0;

			} else {

				// move the ray forward
				rayOrigin = stepRayOrigin( rayOrigin, rayDirection, - faceNormal, dist );

			}

		} else {

			return false;

		}

	}

	return false;

}

`;var aa=`

	// step through multiple surface hits and accumulate color attenuation based on transmissive surfaces
	// returns true if a solid surface was hit
	bool attenuateHit(
		RenderState state,
		Ray ray, float rayDist,
		out vec3 color
	) {

		// store the original bounce index so we can reset it after
		uint originalBounceIndex = sobolBounceIndex;

		int traversals = state.traversals;
		int transmissiveTraversals = state.transmissiveTraversals;
		bool isShadowRay = state.isShadowRay;
		Material fogMaterial = state.fogMaterial;

		vec3 startPoint = ray.origin;

		// hit results
		SurfaceHit surfaceHit;

		color = vec3( 1.0 );

		bool result = true;
		for ( int i = 0; i < traversals; i ++ ) {

			sobolBounceIndex ++;

			int hitType = traceScene( ray, fogMaterial, surfaceHit );

			if ( hitType == FOG_HIT ) {

				result = true;
				break;

			} else if ( hitType == SURFACE_HIT ) {

				float totalDist = distance( startPoint, ray.origin + ray.direction * surfaceHit.dist );
				if ( totalDist > rayDist ) {

					result = false;
					break;

				}

				// TODO: attenuate the contribution based on the PDF of the resulting ray including refraction values
				// Should be able to work using the material BSDF functions which will take into account specularity, etc.
				// TODO: should we account for emissive surfaces here?

				uint materialIndex = uTexelFetch1D( materialIndexAttribute, surfaceHit.faceIndices.x ).r;
				Material material = readMaterialInfo( materials, materialIndex );

				// adjust the ray to the new surface
				bool isEntering = surfaceHit.side == 1.0;
				ray.origin = stepRayOrigin( ray.origin, ray.direction, - surfaceHit.faceNormal, surfaceHit.dist );

				#if FEATURE_FOG

				if ( material.fogVolume ) {

					fogMaterial = material;
					fogMaterial.fogVolume = surfaceHit.side == 1.0;
					i -= sign( transmissiveTraversals );
					transmissiveTraversals --;
					continue;

				}

				#endif

				if ( ! material.castShadow && isShadowRay ) {

					continue;

				}

				vec2 uv = textureSampleBarycoord( attributesArray, ATTR_UV, surfaceHit.barycoord, surfaceHit.faceIndices.xyz ).xy;
				vec4 vertexColor = textureSampleBarycoord( attributesArray, ATTR_COLOR, surfaceHit.barycoord, surfaceHit.faceIndices.xyz );

				// albedo
				vec4 albedo = vec4( material.color, material.opacity );
				if ( material.map != - 1 ) {

					vec3 uvPrime = material.mapTransform * vec3( uv, 1 );
					albedo *= texture2D( textures, vec3( uvPrime.xy, material.map ) );

				}

				if ( material.vertexColors ) {

					albedo *= vertexColor;

				}

				// alphaMap
				if ( material.alphaMap != - 1 ) {

					vec3 uvPrime = material.alphaMapTransform * vec3( uv, 1 );
					albedo.a *= texture2D( textures, vec3( uvPrime.xy, material.alphaMap ) ).x;

				}

				// transmission
				float transmission = material.transmission;
				if ( material.transmissionMap != - 1 ) {

					vec3 uvPrime = material.transmissionMapTransform * vec3( uv, 1 );
					transmission *= texture2D( textures, vec3( uvPrime.xy, material.transmissionMap ) ).r;

				}

				// metalness
				float metalness = material.metalness;
				if ( material.metalnessMap != - 1 ) {

					vec3 uvPrime = material.metalnessMapTransform * vec3( uv, 1 );
					metalness *= texture2D( textures, vec3( uvPrime.xy, material.metalnessMap ) ).b;

				}

				float alphaTest = material.alphaTest;
				bool useAlphaTest = alphaTest != 0.0;
				float transmissionFactor = ( 1.0 - metalness ) * transmission;
				if (
					transmissionFactor < rand( 9 ) && ! (
						// material sidedness
						material.side != 0.0 && surfaceHit.side == material.side

						// alpha test
						|| useAlphaTest && albedo.a < alphaTest

						// opacity
						|| material.transparent && ! useAlphaTest && albedo.a < rand( 10 )
					)
				) {

					result = true;
					break;

				}

				if ( surfaceHit.side == 1.0 && isEntering ) {

					// only attenuate by surface color on the way in
					color *= mix( vec3( 1.0 ), albedo.rgb, transmissionFactor );

				} else if ( surfaceHit.side == - 1.0 ) {

					// attenuate by medium once we hit the opposite side of the model
					color *= transmissionAttenuation( surfaceHit.dist, material.attenuationColor, material.attenuationDistance );

				}

				bool isTransmissiveRay = dot( ray.direction, surfaceHit.faceNormal * surfaceHit.side ) < 0.0;
				if ( ( isTransmissiveRay || isEntering ) && transmissiveTraversals > 0 ) {

					i -= sign( transmissiveTraversals );
					transmissiveTraversals --;

				}

			} else {

				result = false;
				break;

			}

		}

		// reset the bounce index
		sobolBounceIndex = originalBounceIndex;
		return result;

	}

`;var la=`

	vec3 ndcToRayOrigin( vec2 coord ) {

		vec4 rayOrigin4 = cameraWorldMatrix * invProjectionMatrix * vec4( coord, - 1.0, 1.0 );
		return rayOrigin4.xyz / rayOrigin4.w;
	}

	Ray getCameraRay() {

		vec2 ssd = vec2( 1.0 ) / resolution;

		// Jitter the camera ray by finding a uv coordinate at a random sample
		// around this pixel's UV coordinate for AA
		vec2 ruv = rand2( 0 );
		vec2 jitteredUv = vUv + vec2( tentFilter( ruv.x ) * ssd.x, tentFilter( ruv.y ) * ssd.y );
		Ray ray;

		#if CAMERA_TYPE == 2

			// Equirectangular projection
			vec4 rayDirection4 = vec4( equirectUvToDirection( jitteredUv ), 0.0 );
			vec4 rayOrigin4 = vec4( 0.0, 0.0, 0.0, 1.0 );

			rayDirection4 = cameraWorldMatrix * rayDirection4;
			rayOrigin4 = cameraWorldMatrix * rayOrigin4;

			ray.direction = normalize( rayDirection4.xyz );
			ray.origin = rayOrigin4.xyz / rayOrigin4.w;

		#else

			// get [- 1, 1] normalized device coordinates
			vec2 ndc = 2.0 * jitteredUv - vec2( 1.0 );
			ray.origin = ndcToRayOrigin( ndc );

			#if CAMERA_TYPE == 1

				// Orthographic projection
				ray.direction = ( cameraWorldMatrix * vec4( 0.0, 0.0, - 1.0, 0.0 ) ).xyz;
				ray.direction = normalize( ray.direction );

			#else

				// Perspective projection
				ray.direction = normalize( mat3( cameraWorldMatrix ) * ( invProjectionMatrix * vec4( ndc, 0.0, 1.0 ) ).xyz );

			#endif

		#endif

		#if FEATURE_DOF
		{

			// depth of field
			vec3 focalPoint = ray.origin + normalize( ray.direction ) * physicalCamera.focusDistance;

			// get the aperture sample
			// if blades === 0 then we assume a circle
			vec3 shapeUVW= rand3( 1 );
			int blades = physicalCamera.apertureBlades;
			float anamorphicRatio = physicalCamera.anamorphicRatio;
			vec2 apertureSample = sampleAperture( blades, shapeUVW );
			apertureSample *= physicalCamera.bokehSize * 0.5 * 1e-3;

			// rotate the aperture shape
			apertureSample =
				rotateVector( apertureSample, physicalCamera.apertureRotation ) *
				saturate( vec2( anamorphicRatio, 1.0 / anamorphicRatio ) );

			// create the new ray
			ray.origin += ( cameraWorldMatrix * vec4( apertureSample, 0.0, 0.0 ) ).xyz;
			ray.direction = focalPoint - ray.origin;

		}
		#endif

		ray.direction = normalize( ray.direction );

		return ray;

	}

`;var ca=`

	vec3 directLightContribution( vec3 worldWo, SurfaceRecord surf, RenderState state, vec3 rayOrigin ) {

		vec3 result = vec3( 0.0 );

		// uniformly pick a light or environment map
		if( lightsDenom != 0.0 && rand( 5 ) < float( lights.count ) / lightsDenom ) {

			// sample a light or environment
			LightRecord lightRec = randomLightSample( lights.tex, iesProfiles, lights.count, rayOrigin, rand3( 6 ) );

			bool isSampleBelowSurface = ! surf.volumeParticle && dot( surf.faceNormal, lightRec.direction ) < 0.0;
			if ( isSampleBelowSurface ) {

				lightRec.pdf = 0.0;

			}

			// check if a ray could even reach the light area
			Ray lightRay;
			lightRay.origin = rayOrigin;
			lightRay.direction = lightRec.direction;
			vec3 attenuatedColor;
			if (
				lightRec.pdf > 0.0 &&
				isDirectionValid( lightRec.direction, surf.normal, surf.faceNormal ) &&
				! attenuateHit( state, lightRay, lightRec.dist, attenuatedColor )
			) {

				// get the material pdf
				vec3 sampleColor;
				float lightMaterialPdf = bsdfResult( worldWo, lightRec.direction, surf, sampleColor );
				bool isValidSampleColor = all( greaterThanEqual( sampleColor, vec3( 0.0 ) ) );
				if ( lightMaterialPdf > 0.0 && isValidSampleColor ) {

					// weight the direct light contribution
					float lightPdf = lightRec.pdf / lightsDenom;
					float misWeight = lightRec.type == SPOT_LIGHT_TYPE || lightRec.type == DIR_LIGHT_TYPE || lightRec.type == POINT_LIGHT_TYPE ? 1.0 : misHeuristic( lightPdf, lightMaterialPdf );
					result = attenuatedColor * lightRec.emission * state.throughputColor * sampleColor * misWeight / lightPdf;

				}

			}

		} else if ( envMapInfo.totalSum != 0.0 && environmentIntensity != 0.0 ) {

			// find a sample in the environment map to include in the contribution
			vec3 envColor, envDirection;
			float envPdf = sampleEquirectProbability( rand2( 7 ), envColor, envDirection );
			envDirection = invEnvRotation3x3 * envDirection;

			// this env sampling is not set up for transmissive sampling and yields overly bright
			// results so we ignore the sample in this case.
			// TODO: this should be improved but how? The env samples could traverse a few layers?
			bool isSampleBelowSurface = ! surf.volumeParticle && dot( surf.faceNormal, envDirection ) < 0.0;
			if ( isSampleBelowSurface ) {

				envPdf = 0.0;

			}

			// check if a ray could even reach the surface
			Ray envRay;
			envRay.origin = rayOrigin;
			envRay.direction = envDirection;
			vec3 attenuatedColor;
			if (
				envPdf > 0.0 &&
				isDirectionValid( envDirection, surf.normal, surf.faceNormal ) &&
				! attenuateHit( state, envRay, INFINITY, attenuatedColor )
			) {

				// get the material pdf
				vec3 sampleColor;
				float envMaterialPdf = bsdfResult( worldWo, envDirection, surf, sampleColor );
				bool isValidSampleColor = all( greaterThanEqual( sampleColor, vec3( 0.0 ) ) );
				if ( envMaterialPdf > 0.0 && isValidSampleColor ) {

					// weight the direct light contribution
					envPdf /= lightsDenom;
					float misWeight = misHeuristic( envPdf, envMaterialPdf );
					result = attenuatedColor * environmentIntensity * envColor * state.throughputColor * sampleColor * misWeight / envPdf;

				}

			}

		}

		// Function changed to have a single return statement to potentially help with crashes on Mac OS.
		// See issue #470
		return result;

	}

`;var ua=`

	#define SKIP_SURFACE 0
	#define HIT_SURFACE 1
	int getSurfaceRecord(
		Material material, SurfaceHit surfaceHit, sampler2DArray attributesArray,
		float accumulatedRoughness,
		inout SurfaceRecord surf
	) {

		if ( material.fogVolume ) {

			vec3 normal = vec3( 0, 0, 1 );

			SurfaceRecord fogSurface;
			fogSurface.volumeParticle = true;
			fogSurface.color = material.color;
			fogSurface.emission = material.emissiveIntensity * material.emissive;
			fogSurface.normal = normal;
			fogSurface.faceNormal = normal;
			fogSurface.clearcoatNormal = normal;

			surf = fogSurface;
			return HIT_SURFACE;

		}

		// uv coord for textures
		vec2 uv = textureSampleBarycoord( attributesArray, ATTR_UV, surfaceHit.barycoord, surfaceHit.faceIndices.xyz ).xy;
		vec4 vertexColor = textureSampleBarycoord( attributesArray, ATTR_COLOR, surfaceHit.barycoord, surfaceHit.faceIndices.xyz );

		// albedo
		vec4 albedo = vec4( material.color, material.opacity );
		if ( material.map != - 1 ) {

			vec3 uvPrime = material.mapTransform * vec3( uv, 1 );
			albedo *= texture2D( textures, vec3( uvPrime.xy, material.map ) );

		}

		if ( material.vertexColors ) {

			albedo *= vertexColor;

		}

		// alphaMap
		if ( material.alphaMap != - 1 ) {

			vec3 uvPrime = material.alphaMapTransform * vec3( uv, 1 );
			albedo.a *= texture2D( textures, vec3( uvPrime.xy, material.alphaMap ) ).x;

		}

		// possibly skip this sample if it's transparent, alpha test is enabled, or we hit the wrong material side
		// and it's single sided.
		// - alpha test is disabled when it === 0
		// - the material sidedness test is complicated because we want light to pass through the back side but still
		// be able to see the front side. This boolean checks if the side we hit is the front side on the first ray
		// and we're rendering the other then we skip it. Do the opposite on subsequent bounces to get incoming light.
		float alphaTest = material.alphaTest;
		bool useAlphaTest = alphaTest != 0.0;
		if (
			// material sidedness
			material.side != 0.0 && surfaceHit.side != material.side

			// alpha test
			|| useAlphaTest && albedo.a < alphaTest

			// opacity
			|| material.transparent && ! useAlphaTest && albedo.a < rand( 3 )
		) {

			return SKIP_SURFACE;

		}

		// fetch the interpolated smooth normal
		vec3 normal = normalize( textureSampleBarycoord(
			attributesArray,
			ATTR_NORMAL,
			surfaceHit.barycoord,
			surfaceHit.faceIndices.xyz
		).xyz );

		// roughness
		float roughness = material.roughness;
		if ( material.roughnessMap != - 1 ) {

			vec3 uvPrime = material.roughnessMapTransform * vec3( uv, 1 );
			roughness *= texture2D( textures, vec3( uvPrime.xy, material.roughnessMap ) ).g;

		}

		// metalness
		float metalness = material.metalness;
		if ( material.metalnessMap != - 1 ) {

			vec3 uvPrime = material.metalnessMapTransform * vec3( uv, 1 );
			metalness *= texture2D( textures, vec3( uvPrime.xy, material.metalnessMap ) ).b;

		}

		// emission
		vec3 emission = material.emissiveIntensity * material.emissive;
		if ( material.emissiveMap != - 1 ) {

			vec3 uvPrime = material.emissiveMapTransform * vec3( uv, 1 );
			emission *= texture2D( textures, vec3( uvPrime.xy, material.emissiveMap ) ).xyz;

		}

		// transmission
		float transmission = material.transmission;
		if ( material.transmissionMap != - 1 ) {

			vec3 uvPrime = material.transmissionMapTransform * vec3( uv, 1 );
			transmission *= texture2D( textures, vec3( uvPrime.xy, material.transmissionMap ) ).r;

		}

		// normal
		if ( material.flatShading ) {

			// if we're rendering a flat shaded object then use the face normals - the face normal
			// is provided based on the side the ray hits the mesh so flip it to align with the
			// interpolated vertex normals.
			normal = surfaceHit.faceNormal * surfaceHit.side;

		}

		vec3 baseNormal = normal;
		if ( material.normalMap != - 1 ) {

			vec4 tangentSample = textureSampleBarycoord(
				attributesArray,
				ATTR_TANGENT,
				surfaceHit.barycoord,
				surfaceHit.faceIndices.xyz
			);

			// some provided tangents can be malformed (0, 0, 0) causing the normal to be degenerate
			// resulting in NaNs and slow path tracing.
			if ( length( tangentSample.xyz ) > 0.0 ) {

				vec3 tangent = normalize( tangentSample.xyz );
				vec3 bitangent = normalize( cross( normal, tangent ) * tangentSample.w );
				mat3 vTBN = mat3( tangent, bitangent, normal );

				vec3 uvPrime = material.normalMapTransform * vec3( uv, 1 );
				vec3 texNormal = texture2D( textures, vec3( uvPrime.xy, material.normalMap ) ).xyz * 2.0 - 1.0;
				texNormal.xy *= material.normalScale;
				normal = vTBN * texNormal;

			}

		}

		normal *= surfaceHit.side;

		// clearcoat
		float clearcoat = material.clearcoat;
		if ( material.clearcoatMap != - 1 ) {

			vec3 uvPrime = material.clearcoatMapTransform * vec3( uv, 1 );
			clearcoat *= texture2D( textures, vec3( uvPrime.xy, material.clearcoatMap ) ).r;

		}

		// clearcoatRoughness
		float clearcoatRoughness = material.clearcoatRoughness;
		if ( material.clearcoatRoughnessMap != - 1 ) {

			vec3 uvPrime = material.clearcoatRoughnessMapTransform * vec3( uv, 1 );
			clearcoatRoughness *= texture2D( textures, vec3( uvPrime.xy, material.clearcoatRoughnessMap ) ).g;

		}

		// clearcoatNormal
		vec3 clearcoatNormal = baseNormal;
		if ( material.clearcoatNormalMap != - 1 ) {

			vec4 tangentSample = textureSampleBarycoord(
				attributesArray,
				ATTR_TANGENT,
				surfaceHit.barycoord,
				surfaceHit.faceIndices.xyz
			);

			// some provided tangents can be malformed (0, 0, 0) causing the normal to be degenerate
			// resulting in NaNs and slow path tracing.
			if ( length( tangentSample.xyz ) > 0.0 ) {

				vec3 tangent = normalize( tangentSample.xyz );
				vec3 bitangent = normalize( cross( clearcoatNormal, tangent ) * tangentSample.w );
				mat3 vTBN = mat3( tangent, bitangent, clearcoatNormal );

				vec3 uvPrime = material.clearcoatNormalMapTransform * vec3( uv, 1 );
				vec3 texNormal = texture2D( textures, vec3( uvPrime.xy, material.clearcoatNormalMap ) ).xyz * 2.0 - 1.0;
				texNormal.xy *= material.clearcoatNormalScale;
				clearcoatNormal = vTBN * texNormal;

			}

		}

		clearcoatNormal *= surfaceHit.side;

		// sheenColor
		vec3 sheenColor = material.sheenColor;
		if ( material.sheenColorMap != - 1 ) {

			vec3 uvPrime = material.sheenColorMapTransform * vec3( uv, 1 );
			sheenColor *= texture2D( textures, vec3( uvPrime.xy, material.sheenColorMap ) ).rgb;

		}

		// sheenRoughness
		float sheenRoughness = material.sheenRoughness;
		if ( material.sheenRoughnessMap != - 1 ) {

			vec3 uvPrime = material.sheenRoughnessMapTransform * vec3( uv, 1 );
			sheenRoughness *= texture2D( textures, vec3( uvPrime.xy, material.sheenRoughnessMap ) ).a;

		}

		// iridescence
		float iridescence = material.iridescence;
		if ( material.iridescenceMap != - 1 ) {

			vec3 uvPrime = material.iridescenceMapTransform * vec3( uv, 1 );
			iridescence *= texture2D( textures, vec3( uvPrime.xy, material.iridescenceMap ) ).r;

		}

		// iridescence thickness
		float iridescenceThickness = material.iridescenceThicknessMaximum;
		if ( material.iridescenceThicknessMap != - 1 ) {

			vec3 uvPrime = material.iridescenceThicknessMapTransform * vec3( uv, 1 );
			float iridescenceThicknessSampled = texture2D( textures, vec3( uvPrime.xy, material.iridescenceThicknessMap ) ).g;
			iridescenceThickness = mix( material.iridescenceThicknessMinimum, material.iridescenceThicknessMaximum, iridescenceThicknessSampled );

		}

		iridescence = iridescenceThickness == 0.0 ? 0.0 : iridescence;

		// specular color
		vec3 specularColor = material.specularColor;
		if ( material.specularColorMap != - 1 ) {

			vec3 uvPrime = material.specularColorMapTransform * vec3( uv, 1 );
			specularColor *= texture2D( textures, vec3( uvPrime.xy, material.specularColorMap ) ).rgb;

		}

		// specular intensity
		float specularIntensity = material.specularIntensity;
		if ( material.specularIntensityMap != - 1 ) {

			vec3 uvPrime = material.specularIntensityMapTransform * vec3( uv, 1 );
			specularIntensity *= texture2D( textures, vec3( uvPrime.xy, material.specularIntensityMap ) ).a;

		}

		surf.volumeParticle = false;

		surf.faceNormal = surfaceHit.faceNormal;
		surf.normal = normal;

		surf.metalness = metalness;
		surf.color = albedo.rgb;
		surf.emission = emission;

		surf.ior = material.ior;
		surf.transmission = transmission;
		surf.thinFilm = material.thinFilm;
		surf.attenuationColor = material.attenuationColor;
		surf.attenuationDistance = material.attenuationDistance;

		surf.clearcoatNormal = clearcoatNormal;
		surf.clearcoat = clearcoat;

		surf.sheen = material.sheen;
		surf.sheenColor = sheenColor;

		surf.iridescence = iridescence;
		surf.iridescenceIor = material.iridescenceIor;
		surf.iridescenceThickness = iridescenceThickness;

		surf.specularColor = specularColor;
		surf.specularIntensity = specularIntensity;

		// apply perceptual roughness factor from gltf. sheen perceptual roughness is
		// applied by its brdf function
		// https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#microfacet-surfaces
		surf.roughness = roughness * roughness;
		surf.clearcoatRoughness = clearcoatRoughness * clearcoatRoughness;
		surf.sheenRoughness = sheenRoughness;

		// frontFace is used to determine transmissive properties and PDF. If no transmission is used
		// then we can just always assume this is a front face.
		surf.frontFace = surfaceHit.side == 1.0 || transmission == 0.0;
		surf.eta = material.thinFilm || surf.frontFace ? 1.0 / material.ior : material.ior;
		surf.f0 = iorRatioToF0( surf.eta );

		// Compute the filtered roughness value to use during specular reflection computations.
		// The accumulated roughness value is scaled by a user setting and a "magic value" of 5.0.
		// If we're exiting something transmissive then scale the factor down significantly so we can retain
		// sharp internal reflections
		surf.filteredRoughness = applyFilteredGlossy( surf.roughness, accumulatedRoughness );
		surf.filteredClearcoatRoughness = applyFilteredGlossy( surf.clearcoatRoughness, accumulatedRoughness );

		// get the normal frames
		surf.normalBasis = getBasisFromNormal( surf.normal );
		surf.normalInvBasis = inverse( surf.normalBasis );

		surf.clearcoatBasis = getBasisFromNormal( surf.clearcoatNormal );
		surf.clearcoatInvBasis = inverse( surf.clearcoatBasis );

		return HIT_SURFACE;

	}
`;var fa=`

	struct Ray {

		vec3 origin;
		vec3 direction;

	};

	struct SurfaceHit {

		uvec4 faceIndices;
		vec3 barycoord;
		vec3 faceNormal;
		float side;
		float dist;

	};

	struct RenderState {

		bool firstRay;
		bool transmissiveRay;
		bool isShadowRay;
		float accumulatedRoughness;
		int transmissiveTraversals;
		int traversals;
		uint depth;
		vec3 throughputColor;
		Material fogMaterial;

	};

	RenderState initRenderState() {

		RenderState result;
		result.firstRay = true;
		result.transmissiveRay = true;
		result.isShadowRay = false;
		result.accumulatedRoughness = 0.0;
		result.transmissiveTraversals = 0;
		result.traversals = 0;
		result.throughputColor = vec3( 1.0 );
		result.depth = 0u;
		result.fogMaterial.fogVolume = false;
		return result;

	}

`;var ha=`

	#define NO_HIT 0
	#define SURFACE_HIT 1
	#define LIGHT_HIT 2
	#define FOG_HIT 3

	// Passing the global variable 'lights' into this function caused shader program errors.
	// So global variables like 'lights' and 'bvh' were moved out of the function parameters.
	// For more information, refer to: https://github.com/gkjohnson/three-gpu-pathtracer/pull/457
	int traceScene(
		Ray ray, Material fogMaterial, inout SurfaceHit surfaceHit
	) {

		int result = NO_HIT;
		bool hit = bvhIntersectFirstHit( bvh, ray.origin, ray.direction, surfaceHit.faceIndices, surfaceHit.faceNormal, surfaceHit.barycoord, surfaceHit.side, surfaceHit.dist );

		#if FEATURE_FOG

		if ( fogMaterial.fogVolume ) {

			// offset the distance so we don't run into issues with particles on the same surface
			// as other objects
			float particleDist = intersectFogVolume( fogMaterial, rand( 1 ) );
			if ( particleDist + RAY_OFFSET < surfaceHit.dist ) {

				surfaceHit.side = 1.0;
				surfaceHit.faceNormal = normalize( - ray.direction );
				surfaceHit.dist = particleDist;
				return FOG_HIT;

			}

		}

		#endif

		if ( hit ) {

			result = SURFACE_HIT;

		}

		return result;

	}

`;var xr=class extends we{onBeforeRender(){this.setDefine("FEATURE_DOF",this.physicalCamera.bokehSize===0?0:1),this.setDefine("FEATURE_BACKGROUND_MAP",this.backgroundMap?1:0),this.setDefine("FEATURE_FOG",this.materials.features.isUsed("FOG")?1:0)}constructor(e){super({transparent:!0,depthWrite:!1,defines:{FEATURE_MIS:1,FEATURE_RUSSIAN_ROULETTE:1,FEATURE_DOF:1,FEATURE_BACKGROUND_MAP:0,FEATURE_FOG:1,RANDOM_TYPE:2,CAMERA_TYPE:0,DEBUG_MODE:0,ATTR_NORMAL:0,ATTR_TANGENT:1,ATTR_UV:2,ATTR_COLOR:3,MATERIAL_PIXELS:ur},uniforms:{resolution:{value:new Mu},opacity:{value:1},bounces:{value:10},transmissiveBounces:{value:10},filterGlossyFactor:{value:0},physicalCamera:{value:new ir},cameraWorldMatrix:{value:new vr},invProjectionMatrix:{value:new vr},bvh:{value:new Hi},attributesArray:{value:new ar},materialIndexAttribute:{value:new Tt},materials:{value:new cr},textures:{value:new Kt().texture},lights:{value:new nr},iesProfiles:{value:new Kt(360,180,{type:Pu,wrapS:ma,wrapT:ma}).texture},environmentIntensity:{value:1},environmentRotation:{value:new vr},envMapInfo:{value:new sr},backgroundBlur:{value:0},backgroundMap:{value:null},backgroundAlpha:{value:1},backgroundIntensity:{value:1},backgroundRotation:{value:new vr},seed:{value:0},sobolTexture:{value:null},stratifiedTexture:{value:new mr},stratifiedOffsetTexture:{value:new pr(64,1)}},vertexShader:`

				varying vec2 vUv;
				void main() {

					vec4 mvPosition = vec4( position, 1.0 );
					mvPosition = modelViewMatrix * mvPosition;
					gl_Position = projectionMatrix * mvPosition;

					vUv = uv;

				}

			`,fragmentShader:`
				#define RAY_OFFSET 1e-4
				#define INFINITY 1e20

				precision highp isampler2D;
				precision highp usampler2D;
				precision highp sampler2DArray;
				vec4 envMapTexelToLinear( vec4 a ) { return a; }
				#include <common>

				// bvh intersection
				${$e.common_functions}
				${$e.bvh_struct_definitions}
				${$e.bvh_ray_functions}

				// uniform structs
				${Wo}
				${Go}
				${Vo}
				${qo}
				${$o}

				// random
				#if RANDOM_TYPE == 2 	// Stratified List

					${ea}

				#elif RANDOM_TYPE == 1 	// Sobol

					${_s}
					${Ji}
					${yo}

					#define rand(v) sobol(v)
					#define rand2(v) sobol2(v)
					#define rand3(v) sobol3(v)
					#define rand4(v) sobol4(v)

				#else 					// PCG

				${_s}

					// Using the sobol functions seems to break the the compiler on MacOS
					// - specifically the "sobolReverseBits" function.
					uint sobolPixelIndex = 0u;
					uint sobolPathIndex = 0u;
					uint sobolBounceIndex = 0u;

					#define rand(v) pcgRand()
					#define rand2(v) pcgRand2()
					#define rand3(v) pcgRand3()
					#define rand4(v) pcgRand4()

				#endif

				// common
				${Jo}
				${Qo}
				${gr}
				${Ko}
				${Zo}

				// environment
				uniform EquirectHdrInfo envMapInfo;
				uniform mat4 environmentRotation;
				uniform float environmentIntensity;

				// lighting
				uniform sampler2DArray iesProfiles;
				uniform LightsInfo lights;

				// background
				uniform float backgroundBlur;
				uniform float backgroundAlpha;
				#if FEATURE_BACKGROUND_MAP

				uniform sampler2D backgroundMap;
				uniform mat4 backgroundRotation;
				uniform float backgroundIntensity;

				#endif

				// camera
				uniform mat4 cameraWorldMatrix;
				uniform mat4 invProjectionMatrix;
				#if FEATURE_DOF

				uniform PhysicalCamera physicalCamera;

				#endif

				// geometry
				uniform sampler2DArray attributesArray;
				uniform usampler2D materialIndexAttribute;
				uniform sampler2D materials;
				uniform sampler2DArray textures;
				uniform BVH bvh;

				// path tracer
				uniform int bounces;
				uniform int transmissiveBounces;
				uniform float filterGlossyFactor;
				uniform int seed;

				// image
				uniform vec2 resolution;
				uniform float opacity;

				varying vec2 vUv;

				// globals
				mat3 envRotation3x3;
				mat3 invEnvRotation3x3;
				float lightsDenom;

				// sampling
				${Xo}
				${jo}
				${Yo}

				${oa}
				${ra}
				${na}
				${sa}
				${ia}
				${ta}

				float applyFilteredGlossy( float roughness, float accumulatedRoughness ) {

					return clamp(
						max(
							roughness,
							accumulatedRoughness * filterGlossyFactor * 5.0 ),
						0.0,
						1.0
					);

				}

				vec3 sampleBackground( vec3 direction, vec2 uv ) {

					vec3 sampleDir = sampleHemisphere( direction, uv ) * 0.5 * backgroundBlur;

					#if FEATURE_BACKGROUND_MAP

					sampleDir = normalize( mat3( backgroundRotation ) * direction + sampleDir );
					return backgroundIntensity * sampleEquirectColor( backgroundMap, sampleDir );

					#else

					sampleDir = normalize( envRotation3x3 * direction + sampleDir );
					return environmentIntensity * sampleEquirectColor( envMapInfo.map, sampleDir );

					#endif

				}

				${fa}
				${la}
				${ha}
				${aa}
				${ca}
				${ua}

				void main() {

					// init
					rng_initialize( gl_FragCoord.xy, seed );
					sobolPixelIndex = ( uint( gl_FragCoord.x ) << 16 ) | uint( gl_FragCoord.y );
					sobolPathIndex = uint( seed );

					// get camera ray
					Ray ray = getCameraRay();

					// inverse environment rotation
					envRotation3x3 = mat3( environmentRotation );
					invEnvRotation3x3 = inverse( envRotation3x3 );
					lightsDenom =
						( environmentIntensity == 0.0 || envMapInfo.totalSum == 0.0 ) && lights.count != 0u ?
							float( lights.count ) :
							float( lights.count + 1u );

					// final color
					gl_FragColor = vec4( 0, 0, 0, 1 );

					// surface results
					SurfaceHit surfaceHit;
					ScatterRecord scatterRec;

					// path tracing state
					RenderState state = initRenderState();
					state.transmissiveTraversals = transmissiveBounces;
					#if FEATURE_FOG

					state.fogMaterial.fogVolume = bvhIntersectFogVolumeHit(
						ray.origin, - ray.direction,
						materialIndexAttribute, materials,
						state.fogMaterial
					);

					#endif

					for ( int i = 0; i < bounces; i ++ ) {

						sobolBounceIndex ++;

						state.depth ++;
						state.traversals = bounces - i;
						state.firstRay = i == 0 && state.transmissiveTraversals == transmissiveBounces;

						int hitType = traceScene( ray, state.fogMaterial, surfaceHit );

						// check if we intersect any lights and accumulate the light contribution
						// TODO: we can add support for light surface rendering in the else condition if we
						// add the ability to toggle visibility of the the light
						if ( ! state.firstRay && ! state.transmissiveRay ) {

							LightRecord lightRec;
							float lightDist = hitType == NO_HIT ? INFINITY : surfaceHit.dist;
							for ( uint i = 0u; i < lights.count; i ++ ) {

								if (
									intersectLightAtIndex( lights.tex, ray.origin, ray.direction, i, lightRec ) &&
									lightRec.dist < lightDist
								) {

									#if FEATURE_MIS

									// weight the contribution
									// NOTE: Only area lights are supported for forward sampling and can be hit
									float misWeight = misHeuristic( scatterRec.pdf, lightRec.pdf / lightsDenom );
									gl_FragColor.rgb += lightRec.emission * state.throughputColor * misWeight;

									#else

									gl_FragColor.rgb += lightRec.emission * state.throughputColor;

									#endif

								}

							}

						}

						if ( hitType == NO_HIT ) {

							if ( state.firstRay || state.transmissiveRay ) {

								gl_FragColor.rgb += sampleBackground( ray.direction, rand2( 2 ) ) * state.throughputColor;
								gl_FragColor.a = backgroundAlpha;

							} else {

								#if FEATURE_MIS

								// get the PDF of the hit envmap point
								vec3 envColor;
								float envPdf = sampleEquirect( envRotation3x3 * ray.direction, envColor );
								envPdf /= lightsDenom;

								// and weight the contribution
								float misWeight = misHeuristic( scatterRec.pdf, envPdf );
								gl_FragColor.rgb += environmentIntensity * envColor * state.throughputColor * misWeight;

								#else

								gl_FragColor.rgb +=
									environmentIntensity *
									sampleEquirectColor( envMapInfo.map, envRotation3x3 * ray.direction ) *
									state.throughputColor;

								#endif

							}
							break;

						}

						uint materialIndex = uTexelFetch1D( materialIndexAttribute, surfaceHit.faceIndices.x ).r;
						Material material = readMaterialInfo( materials, materialIndex );

						#if FEATURE_FOG

						if ( hitType == FOG_HIT ) {

							material = state.fogMaterial;
							state.accumulatedRoughness += 0.2;

						} else if ( material.fogVolume ) {

							state.fogMaterial = material;
							state.fogMaterial.fogVolume = surfaceHit.side == 1.0;

							ray.origin = stepRayOrigin( ray.origin, ray.direction, - surfaceHit.faceNormal, surfaceHit.dist );

							i -= sign( state.transmissiveTraversals );
							state.transmissiveTraversals -= sign( state.transmissiveTraversals );
							continue;

						}

						#endif

						// early out if this is a matte material
						if ( material.matte && state.firstRay ) {

							gl_FragColor = vec4( 0.0 );
							break;

						}

						// if we've determined that this is a shadow ray and we've hit an item with no shadow casting
						// then skip it
						if ( ! material.castShadow && state.isShadowRay ) {

							ray.origin = stepRayOrigin( ray.origin, ray.direction, - surfaceHit.faceNormal, surfaceHit.dist );
							continue;

						}

						SurfaceRecord surf;
						if (
							getSurfaceRecord(
								material, surfaceHit, attributesArray, state.accumulatedRoughness,
								surf
							) == SKIP_SURFACE
						) {

							// only allow a limited number of transparency discards otherwise we could
							// crash the context with too long a loop.
							i -= sign( state.transmissiveTraversals );
							state.transmissiveTraversals -= sign( state.transmissiveTraversals );

							ray.origin = stepRayOrigin( ray.origin, ray.direction, - surfaceHit.faceNormal, surfaceHit.dist );
							continue;

						}

						scatterRec = bsdfSample( - ray.direction, surf );
						state.isShadowRay = scatterRec.specularPdf < rand( 4 );

						bool isBelowSurface = ! surf.volumeParticle && dot( scatterRec.direction, surf.faceNormal ) < 0.0;
						vec3 hitPoint = stepRayOrigin( ray.origin, ray.direction, isBelowSurface ? - surf.faceNormal : surf.faceNormal, surfaceHit.dist );

						// next event estimation
						#if FEATURE_MIS

						gl_FragColor.rgb += directLightContribution( - ray.direction, surf, state, hitPoint );

						#endif

						// accumulate a roughness value to offset diffuse, specular, diffuse rays that have high contribution
						// to a single pixel resulting in fireflies
						// TODO: handle transmissive surfaces
						if ( ! surf.volumeParticle && ! isBelowSurface ) {

							// determine if this is a rough normal or not by checking how far off straight up it is
							vec3 halfVector = normalize( - ray.direction + scatterRec.direction );
							state.accumulatedRoughness += max(
								sin( acosApprox( dot( halfVector, surf.normal ) ) ),
								sin( acosApprox( dot( halfVector, surf.clearcoatNormal ) ) )
							);

							state.transmissiveRay = false;

						}

						// accumulate emissive color
						gl_FragColor.rgb += ( surf.emission * state.throughputColor );

						// skip the sample if our PDF or ray is impossible
						if ( scatterRec.pdf <= 0.0 || ! isDirectionValid( scatterRec.direction, surf.normal, surf.faceNormal ) ) {

							break;

						}

						// if we're bouncing around the inside a transmissive material then decrement
						// perform this separate from a bounce
						bool isTransmissiveRay = ! surf.volumeParticle && dot( scatterRec.direction, surf.faceNormal * surfaceHit.side ) < 0.0;
						if ( ( isTransmissiveRay || isBelowSurface ) && state.transmissiveTraversals > 0 ) {

							state.transmissiveTraversals --;
							i --;

						}

						//

						// handle throughput color transformation
						// attenuate the throughput color by the medium color
						if ( ! surf.frontFace ) {

							state.throughputColor *= transmissionAttenuation( surfaceHit.dist, surf.attenuationColor, surf.attenuationDistance );

						}

						#if FEATURE_RUSSIAN_ROULETTE

						// russian roulette path termination
						// https://www.arnoldrenderer.com/research/physically_based_shader_design_in_arnold.pdf
						uint minBounces = 3u;
						float depthProb = float( state.depth < minBounces );

						float rrProb = luminance( state.throughputColor * scatterRec.color / scatterRec.pdf );
						rrProb /= luminance( state.throughputColor );
						rrProb = sqrt( rrProb );
						rrProb = max( rrProb, depthProb );
						rrProb = min( rrProb, 1.0 );
						if ( rand( 8 ) > rrProb ) {

							break;

						}

						// perform sample clamping here to avoid bright pixels
						state.throughputColor *= min( 1.0 / rrProb, 20.0 );

						#endif

						// adjust the throughput and discard and exit if we find discard the sample if there are any NaNs
						state.throughputColor *= scatterRec.color / scatterRec.pdf;
						if ( any( isnan( state.throughputColor ) ) || any( isinf( state.throughputColor ) ) ) {

							break;

						}

						//

						// prepare for next ray
						ray.direction = scatterRec.direction;
						ray.origin = hitPoint;

					}

					gl_FragColor.a *= opacity;

					#if DEBUG_MODE == 1

					// output the number of rays checked in the path and number of
					// transmissive rays encountered.
					gl_FragColor.rgb = vec3(
						float( state.depth ),
						transmissiveBounces - state.transmissiveTraversals,
						0.0
					);
					gl_FragColor.a = 1.0;

					#endif

				}

			`}),this.setValues(e)}};function*Nu(){let{_renderer:t,_fsQuad:e,_blendQuad:i,_primaryTarget:r,_blendTargets:n,_sobolTarget:o,_subframe:s,alpha:l,material:c}=this,h=new Rs,f=new Rs,u=i.material,[a,d]=n;for(;;){l?(u.opacity=this._opacityFactor/(this.samples+1),c.blending=Eu,c.opacity=1):(c.opacity=this._opacityFactor/(this.samples+1),c.blending=Bu);let[g,x,m,T]=s,p=r.width,v=r.height;c.resolution.set(p*m,v*T),c.sobolTexture=o.texture,c.stratifiedTexture.init(20,c.bounces+c.transmissiveBounces+5),c.stratifiedTexture.next(),c.seed++;let y=this.tiles.x||1,w=this.tiles.y||1,I=y*w,S=Math.ceil(p*m),C=Math.ceil(v*T),R=Math.floor(g*p),A=Math.floor(x*v),P=Math.ceil(S/y),_=Math.ceil(C/w);for(let M=0;M<w;M++)for(let D=0;D<y;D++){let N=t.getRenderTarget(),$=t.autoClear,xe=t.getScissorTest();t.getScissor(h),t.getViewport(f);let Ce=D,Fe=M;if(!this.stableTiles){let He=this._currentTile%(y*w);Ce=He%y,Fe=~~(He/y),this._currentTile=He+1}let nt=w-Fe-1;r.scissor.set(R+Ce*P,A+nt*_,Math.min(P,S-Ce*P),Math.min(_,C-nt*_)),r.viewport.set(R,A,S,C),t.setRenderTarget(r),t.setScissorTest(!0),t.autoClear=!1,e.render(t),t.setViewport(f),t.setScissor(h),t.setScissorTest(xe),t.setRenderTarget(N),t.autoClear=$,l&&(u.target1=a.texture,u.target2=r.texture,t.setRenderTarget(d),i.render(t),t.setRenderTarget(N)),this.samples+=1/I,D===y-1&&M===w-1&&(this.samples=Math.round(this.samples)),yield}[a,d]=[d,a]}}var da=new Fu,Jt=class{get material(){return this._fsQuad.material}set material(e){this._fsQuad.material.removeEventListener("recompilation",this._compileFunction),e.addEventListener("recompilation",this._compileFunction),this._fsQuad.material=e}get target(){return this._alpha?this._blendTargets[1]:this._primaryTarget}set alpha(e){this._alpha!==e&&(e||(this._blendTargets[0].dispose(),this._blendTargets[1].dispose()),this._alpha=e,this.reset())}get alpha(){return this._alpha}get isCompiling(){return!!this._compilePromise}constructor(e){this.camera=null,this.tiles=new Du(3,3),this.stableNoise=!1,this.stableTiles=!0,this.samples=0,this._subframe=new Rs(0,0,1,1),this._opacityFactor=1,this._renderer=e,this._alpha=!1,this._fsQuad=new ce(new xr),this._blendQuad=new ce(new Qi),this._task=null,this._currentTile=0,this._compilePromise=null,this._sobolTarget=new er().generate(e),this._primaryTarget=new Cs(1,1,{format:As,type:Is,magFilter:Ct,minFilter:Ct}),this._blendTargets=[new Cs(1,1,{format:As,type:Is,magFilter:Ct,minFilter:Ct}),new Cs(1,1,{format:As,type:Is,magFilter:Ct,minFilter:Ct})],this._compileFunction=()=>{let i=this.compileMaterial(this._fsQuad._mesh);i.then(()=>{this._compilePromise===i&&(this._compilePromise=null)}),this._compilePromise=i},this.material.addEventListener("recompilation",this._compileFunction)}compileMaterial(){return this._renderer.compileAsync(this._fsQuad._mesh)}setCamera(e){let{material:i}=this;i.cameraWorldMatrix.copy(e.matrixWorld),i.invProjectionMatrix.copy(e.projectionMatrixInverse),i.physicalCamera.updateFrom(e);let r=0;e.projectionMatrix.elements[15]>0&&(r=1),e.isEquirectCamera&&(r=2),i.setDefine("CAMERA_TYPE",r),this.camera=e}setSize(e,i){e=Math.ceil(e),i=Math.ceil(i),!(this._primaryTarget.width===e&&this._primaryTarget.height===i)&&(this._primaryTarget.setSize(e,i),this._blendTargets[0].setSize(e,i),this._blendTargets[1].setSize(e,i),this.reset())}getSize(e){e.x=this._primaryTarget.width,e.y=this._primaryTarget.height}dispose(){this._primaryTarget.dispose(),this._blendTargets[0].dispose(),this._blendTargets[1].dispose(),this._sobolTarget.dispose(),this._fsQuad.dispose(),this._blendQuad.dispose(),this._task=null}reset(){let{_renderer:e,_primaryTarget:i,_blendTargets:r}=this,n=e.getRenderTarget(),o=e.getClearAlpha();e.getClearColor(da),e.setRenderTarget(i),e.setClearColor(0,0),e.clearColor(),e.setRenderTarget(r[0]),e.setClearColor(0,0),e.clearColor(),e.setRenderTarget(r[1]),e.setClearColor(0,0),e.clearColor(),e.setClearColor(da,o),e.setRenderTarget(n),this.samples=0,this._task=null,this.material.stratifiedTexture.stableNoise=this.stableNoise,this.stableNoise&&(this.material.seed=0,this.material.stratifiedTexture.reset())}update(){this.material.onBeforeRender(),!this.isCompiling&&(this._task||(this._task=Nu.call(this)),this._task.next())}};import{Color as xa,Vector3 as Gu}from"./three.module.js";import{ClampToEdgeWrapping as Ou,Color as zu,DataTexture as ku,EquirectangularReflectionMapping as Lu,LinearFilter as pa,RepeatWrapping as Uu,RGBAFormat as Hu,Spherical as Wu,Vector2 as va,FloatType as Vu}from"./three.module.js";var Ze=new va,ga=new va,yr=new Wu,br=new zu,ei=class extends ku{constructor(e=512,i=512){super(new Float32Array(e*i*4),e,i,Hu,Vu,Lu,Uu,Ou,pa,pa),this.generationCallback=null}update(){this.dispose(),this.needsUpdate=!0;let{data:e,width:i,height:r}=this.image;for(let n=0;n<i;n++)for(let o=0;o<r;o++){ga.set(i,r),Ze.set(n/i,o/r),Ze.x-=.5,Ze.y=1-Ze.y,yr.theta=Ze.x*2*Math.PI,yr.phi=Ze.y*Math.PI,yr.radius=1,this.generationCallback(yr,Ze,ga,br);let l=4*(o*i+n);e[l+0]=br.r,e[l+1]=br.g,e[l+2]=br.b,e[l+3]=1}}copy(e){return super.copy(e),this.generationCallback=e.generationCallback,this}};var ya=new Gu,Tr=class extends ei{constructor(e=512){super(e,e),this.topColor=new xa().set(16777215),this.bottomColor=new xa().set(0),this.exponent=2,this.generationCallback=(i,r,n,o)=>{ya.setFromSpherical(i);let s=ya.y*.5+.5;o.lerpColors(this.bottomColor,this.topColor,s**this.exponent)}}copy(e){return super.copy(e),this.topColor.copy(e.topColor),this.bottomColor.copy(e.bottomColor),this}};import{ShaderMaterial as qu}from"./three.module.js";var wr=class extends qu{get map(){return this.uniforms.map.value}set map(e){this.uniforms.map.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}constructor(e){super({uniforms:{map:{value:null},opacity:{value:1}},vertexShader:`
				varying vec2 vUv;
				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}
			`,fragmentShader:`
				uniform sampler2D map;
				uniform float opacity;
				varying vec2 vUv;

				vec4 clampedTexelFatch( sampler2D map, ivec2 px, int lod ) {

					vec4 res = texelFetch( map, ivec2( px.x, px.y ), 0 );

					#if defined( TONE_MAPPING )

					res.xyz = toneMapping( res.xyz );

					#endif

			  		return linearToOutputTexel( res );

				}

				void main() {

					vec2 size = vec2( textureSize( map, 0 ) );
					vec2 pxUv = vUv * size;
					vec2 pxCurr = floor( pxUv );
					vec2 pxFrac = fract( pxUv ) - 0.5;
					vec2 pxOffset;
					pxOffset.x = pxFrac.x > 0.0 ? 1.0 : - 1.0;
					pxOffset.y = pxFrac.y > 0.0 ? 1.0 : - 1.0;

					vec2 pxNext = clamp( pxOffset + pxCurr, vec2( 0.0 ), size - 1.0 );
					vec2 alpha = abs( pxFrac );

					vec4 p1 = mix(
						clampedTexelFatch( map, ivec2( pxCurr.x, pxCurr.y ), 0 ),
						clampedTexelFatch( map, ivec2( pxNext.x, pxCurr.y ), 0 ),
						alpha.x
					);

					vec4 p2 = mix(
						clampedTexelFatch( map, ivec2( pxCurr.x, pxNext.y ), 0 ),
						clampedTexelFatch( map, ivec2( pxNext.x, pxNext.y ), 0 ),
						alpha.x
					);

					gl_FragColor = mix( p1, p2, alpha.y );
					gl_FragColor.a *= opacity;
					#include <premultiplied_alpha_fragment>

				}
			`}),this.setValues(e)}};import{DataTexture as $u,DataUtils as ju,EquirectangularReflectionMapping as Yu,FloatType as Xu,HalfFloatType as Qu,LinearFilter as Ku,LinearMipMapLinearFilter as Zu,RGBAFormat as Ju,RepeatWrapping as ba,ShaderMaterial as ef,WebGLRenderTarget as tf}from"./three.module.js";var Ps=class extends ef{constructor(){super({uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:`
				varying vec2 vUv;
				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`
				#define ENVMAP_TYPE_CUBE_UV

				uniform samplerCube envMap;
				uniform float flipEnvMap;
				varying vec2 vUv;

				#include <common>
				#include <cube_uv_reflection_fragment>

				${gr}

				void main() {

					vec3 rayDirection = equirectUvToDirection( vUv );
					rayDirection.x *= flipEnvMap;
					gl_FragColor = textureCube( envMap, rayDirection );

				}`}),this.depthWrite=!1,this.depthTest=!1}},ti=class{constructor(e){this._renderer=e,this._quad=new ce(new Ps)}generate(e,i=null,r=null){if(!e.isCubeTexture)throw new Error("CubeToEquirectMaterial: Source can only be cube textures.");let n=e.images[0],o=this._renderer,s=this._quad;i===null&&(i=4*n.height),r===null&&(r=2*n.height);let l=new tf(i,r,{type:Xu,colorSpace:n.colorSpace}),c=n.height,h=Math.log2(c)-2,f=1/c,u=1/(3*Math.max(Math.pow(2,h),112));s.material.defines.CUBEUV_MAX_MIP=`${h}.0`,s.material.defines.CUBEUV_TEXEL_WIDTH=u,s.material.defines.CUBEUV_TEXEL_HEIGHT=f,s.material.uniforms.envMap.value=e,s.material.uniforms.flipEnvMap.value=e.isRenderTargetTexture?1:-1,s.material.needsUpdate=!0;let a=o.getRenderTarget(),d=o.autoClear;o.autoClear=!0,o.setRenderTarget(l),s.render(o),o.setRenderTarget(a),o.autoClear=d;let g=new Uint16Array(i*r*4),x=new Float32Array(i*r*4);o.readRenderTargetPixels(l,0,0,i,r,x),l.dispose();for(let T=0,p=x.length;T<p;T++)g[T]=ju.toHalfFloat(x[T]);let m=new $u(g,i,r,Ju,Qu);return m.minFilter=Zu,m.magFilter=Ku,m.wrapS=ba,m.wrapT=ba,m.mapping=Yu,m.needsUpdate=!0,m}dispose(){this._quad.dispose()}};function lf(t){return t.extensions.get("EXT_float_blend")}var Rt=new wa,Ms=class{get multipleImportanceSampling(){return!!this._pathTracer.material.defines.FEATURE_MIS}set multipleImportanceSampling(e){this._pathTracer.material.setDefine("FEATURE_MIS",e?1:0)}get transmissiveBounces(){return this._pathTracer.material.transmissiveBounces}set transmissiveBounces(e){this._pathTracer.material.transmissiveBounces=e}get bounces(){return this._pathTracer.material.bounces}set bounces(e){this._pathTracer.material.bounces=e}get filterGlossyFactor(){return this._pathTracer.material.filterGlossyFactor}set filterGlossyFactor(e){this._pathTracer.material.filterGlossyFactor=e}get samples(){return this._pathTracer.samples}get target(){return this._pathTracer.target}get tiles(){return this._pathTracer.tiles}get stableNoise(){return this._pathTracer.stableNoise}set stableNoise(e){this._pathTracer.stableNoise=e}get isCompiling(){return!!this._pathTracer.isCompiling}constructor(e){this._renderer=e,this._generator=new Xi,this._pathTracer=new Jt(e),this._queueReset=!1,this._clock=new nf,this._compilePromise=null,this._lowResPathTracer=new Jt(e),this._lowResPathTracer.tiles.set(1,1),this._quad=new ce(new wr({map:null,transparent:!0,blending:Ta,premultipliedAlpha:e.getContextAttributes().premultipliedAlpha})),this._materials=null,this._previousEnvironment=null,this._previousBackground=null,this._internalBackground=null,this.renderDelay=100,this.minSamples=5,this.fadeDuration=500,this.enablePathTracing=!0,this.pausePathTracing=!1,this.dynamicLowRes=!1,this.lowResScale=.25,this.renderScale=1,this.synchronizeRenderSize=!0,this.rasterizeScene=!0,this.renderToCanvas=!0,this.textureSize=new wa(1024,1024),this.rasterizeSceneCallback=(i,r)=>{this._renderer.render(i,r)},this.renderToCanvasCallback=(i,r,n)=>{let o=r.autoClear;r.autoClear=!1,n.render(r),r.autoClear=o},this.setScene(new sf,new rf)}setBVHWorker(e){this._generator.setBVHWorker(e)}setScene(e,i,r={}){e.updateMatrixWorld(!0),i.updateMatrixWorld();let n=this._generator;if(n.setObjects(e),this._buildAsync)return n.generateAsync(r.onProgress).then(o=>this._updateFromResults(e,i,o));{let o=n.generate();return this._updateFromResults(e,i,o)}}setSceneAsync(...e){this._buildAsync=!0;let i=this.setScene(...e);return this._buildAsync=!1,i}setCamera(e){this.camera=e,this.updateCamera()}updateCamera(){let e=this.camera;e.updateMatrixWorld(),this._pathTracer.setCamera(e),this._lowResPathTracer.setCamera(e),this.reset()}updateMaterials(){let e=this._pathTracer.material,i=this._renderer,r=this._materials,n=this.textureSize,o=Po(r);e.textures.setTextures(i,o,n.x,n.y),e.materials.updateFrom(r,o),this.reset()}updateLights(){let e=this.scene,i=this._renderer,r=this._pathTracer.material,n=Mo(e),o=Ro(n);r.lights.updateFrom(n,o),r.iesProfiles.setTextures(i,o),this.reset()}updateEnvironment(){let e=this.scene,i=this._pathTracer.material;if(this._internalBackground&&(this._internalBackground.dispose(),this._internalBackground=null),i.backgroundBlur=e.backgroundBlurriness,i.backgroundIntensity=e.backgroundIntensity??1,i.backgroundRotation.makeRotationFromEuler(e.backgroundRotation).invert(),e.background===null)i.backgroundMap=null,i.backgroundAlpha=0;else if(e.background.isColor){this._colorBackground=this._colorBackground||new Tr(16);let r=this._colorBackground;r.topColor.equals(e.background)||(r.topColor.set(e.background),r.bottomColor.set(e.background),r.update()),i.backgroundMap=r,i.backgroundAlpha=1}else if(e.background.isCubeTexture){if(e.background!==this._previousBackground){let r=new ti(this._renderer).generate(e.background);this._internalBackground=r,i.backgroundMap=r,i.backgroundAlpha=1}}else i.backgroundMap=e.background,i.backgroundAlpha=1;if(i.environmentIntensity=e.environment!==null?e.environmentIntensity??1:0,i.environmentRotation.makeRotationFromEuler(e.environmentRotation).invert(),this._previousEnvironment!==e.environment&&e.environment!==null)if(e.environment.isCubeTexture){let r=new ti(this._renderer).generate(e.environment);i.envMapInfo.updateFrom(r)}else i.envMapInfo.updateFrom(e.environment);this._previousEnvironment=e.environment,this._previousBackground=e.background,this.reset()}_updateFromResults(e,i,r){let{materials:n,geometry:o,bvh:s,bvhChanged:l,needsMaterialIndexUpdate:c}=r;this._materials=n;let f=this._pathTracer.material;return l&&(f.bvh.updateFrom(s),f.attributesArray.updateFrom(o.attributes.normal,o.attributes.tangent,o.attributes.uv,o.attributes.color)),c&&f.materialIndexAttribute.updateFrom(o.attributes.materialIndex),this._previousScene=e,this.scene=e,this.camera=i,this.updateCamera(),this.updateMaterials(),this.updateEnvironment(),this.updateLights(),r}renderSample(){let e=this._lowResPathTracer,i=this._pathTracer,r=this._renderer,n=this._clock,o=this._quad;this._updateScale(),this._queueReset&&(i.reset(),e.reset(),this._queueReset=!1,o.material.opacity=0,n.start());let s=n.getDelta()*1e3,l=n.getElapsedTime()*1e3;if(!this.pausePathTracing&&this.enablePathTracing&&this.renderDelay<=l&&!this.isCompiling&&i.update(),i.alpha=i.material.backgroundAlpha!==1||!lf(r),e.alpha=i.alpha,this.renderToCanvas){let c=this._renderer,h=this.minSamples;if(l>=this.renderDelay&&this.samples>=this.minSamples&&(this.fadeDuration!==0?o.material.opacity=Math.min(o.material.opacity+s/this.fadeDuration,1):o.material.opacity=1),!this.enablePathTracing||this.samples<h||o.material.opacity<1){if(this.dynamicLowRes&&!this.isCompiling){e.samples<1&&(e.material=i.material,e.update());let f=o.material.opacity;o.material.opacity=1-o.material.opacity,o.material.map=e.target.texture,o.render(c),o.material.opacity=f}(!this.dynamicLowRes&&this.rasterizeScene||this.dynamicLowRes&&this.isCompiling)&&this.rasterizeSceneCallback(this.scene,this.camera)}this.enablePathTracing&&o.material.opacity>0&&(o.material.opacity<1&&(o.material.blending=this.dynamicLowRes?af:of),o.material.map=i.target.texture,this.renderToCanvasCallback(i.target,c,o),o.material.blending=Ta)}}reset(){this._queueReset=!0,this._pathTracer.samples=0}dispose(){this._quad.dispose(),this._quad.material.dispose(),this._pathTracer.dispose()}_updateScale(){if(this.synchronizeRenderSize){this._renderer.getDrawingBufferSize(Rt);let e=Math.floor(this.renderScale*Rt.x),i=Math.floor(this.renderScale*Rt.y);if(this._pathTracer.getSize(Rt),Rt.x!==e||Rt.y!==i){let r=this.lowResScale;this._pathTracer.setSize(e,i),this._lowResPathTracer.setSize(Math.floor(e*r),Math.floor(i*r))}}}};import{NoBlending as cf}from"./three.module.js";var Fs=class extends we{constructor(e){super({blending:cf,transparent:!1,depthWrite:!1,depthTest:!1,defines:{USE_SLIDER:0},uniforms:{sigma:{value:5},threshold:{value:.03},kSigma:{value:1},map:{value:null},opacity:{value:1}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}

			`,fragmentShader:`

				//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
				//  Copyright (c) 2018-2019 Michele Morrone
				//  All rights reserved.
				//
				//  https://michelemorrone.eu - https://BrutPitt.com
				//
				//  me@michelemorrone.eu - brutpitt@gmail.com
				//  twitter: @BrutPitt - github: BrutPitt
				//
				//  https://github.com/BrutPitt/glslSmartDeNoise/
				//
				//  This software is distributed under the terms of the BSD 2-Clause license
				//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

				uniform sampler2D map;

				uniform float sigma;
				uniform float threshold;
				uniform float kSigma;
				uniform float opacity;

				varying vec2 vUv;

				#define INV_SQRT_OF_2PI 0.39894228040143267793994605993439
				#define INV_PI 0.31830988618379067153776752674503

				// Parameters:
				//	 sampler2D tex	 - sampler image / texture
				//	 vec2 uv		   - actual fragment coord
				//	 float sigma  >  0 - sigma Standard Deviation
				//	 float kSigma >= 0 - sigma coefficient
				//		 kSigma * sigma  -->  radius of the circular kernel
				//	 float threshold   - edge sharpening threshold
				vec4 smartDeNoise( sampler2D tex, vec2 uv, float sigma, float kSigma, float threshold ) {

					float radius = round( kSigma * sigma );
					float radQ = radius * radius;

					float invSigmaQx2 = 0.5 / ( sigma * sigma );
					float invSigmaQx2PI = INV_PI * invSigmaQx2;

					float invThresholdSqx2 = 0.5 / ( threshold * threshold );
					float invThresholdSqrt2PI = INV_SQRT_OF_2PI / threshold;

					vec4 centrPx = texture2D( tex, uv );
					centrPx.rgb *= centrPx.a;

					float zBuff = 0.0;
					vec4 aBuff = vec4( 0.0 );
					vec2 size = vec2( textureSize( tex, 0 ) );

					vec2 d;
					for ( d.x = - radius; d.x <= radius; d.x ++ ) {

						float pt = sqrt( radQ - d.x * d.x );

						for ( d.y = - pt; d.y <= pt; d.y ++ ) {

							float blurFactor = exp( - dot( d, d ) * invSigmaQx2 ) * invSigmaQx2PI;

							vec4 walkPx = texture2D( tex, uv + d / size );
							walkPx.rgb *= walkPx.a;

							vec4 dC = walkPx - centrPx;
							float deltaFactor = exp( - dot( dC.rgba, dC.rgba ) * invThresholdSqx2 ) * invThresholdSqrt2PI * blurFactor;

							zBuff += deltaFactor;
							aBuff += deltaFactor * walkPx;

						}

					}

					return aBuff / zBuff;

				}

				void main() {

					gl_FragColor = smartDeNoise( map, vec2( vUv.x, vUv.y ), sigma, kSigma, threshold );
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
					#include <premultiplied_alpha_fragment>

					gl_FragColor.a *= opacity;

				}

			`}),this.setValues(e)}};var Ws=(t,e,i)=>{if(!e.has(t))throw TypeError("Cannot "+i)},b=(t,e,i)=>(Ws(t,e,"read from private field"),i?i.call(t):e.get(t)),O=(t,e,i)=>{if(e.has(t))throw TypeError("Cannot add the same private member more than once");e instanceof WeakSet?e.add(t):e.set(t,i)},te=(t,e,i,r)=>(Ws(t,e,"write to private field"),r?r.call(t,i):e.set(t,i),i),uf=(t,e,i,r)=>({set _(n){te(t,e,n,i)},get _(){return b(t,e,r)}}),L=(t,e,i)=>(Ws(t,e,"access private method"),i),U=new Uint8Array(8),Ie=new DataView(U.buffer),J=t=>[(t%256+256)%256],G=t=>(Ie.setUint16(0,t,!1),[U[0],U[1]]),ff=t=>(Ie.setInt16(0,t,!1),[U[0],U[1]]),_a=t=>(Ie.setUint32(0,t,!1),[U[1],U[2],U[3]]),F=t=>(Ie.setUint32(0,t,!1),[U[0],U[1],U[2],U[3]]),hf=t=>(Ie.setInt32(0,t,!1),[U[0],U[1],U[2],U[3]]),st=t=>(Ie.setUint32(0,Math.floor(t/2**32),!1),Ie.setUint32(4,t,!1),[U[0],U[1],U[2],U[3],U[4],U[5],U[6],U[7]]),Vs=t=>(Ie.setInt16(0,2**8*t,!1),[U[0],U[1]]),_e=t=>(Ie.setInt32(0,2**16*t,!1),[U[0],U[1],U[2],U[3]]),Ds=t=>(Ie.setInt32(0,2**30*t,!1),[U[0],U[1],U[2],U[3]]),me=(t,e=!1)=>{let i=Array(t.length).fill(null).map((r,n)=>t.charCodeAt(n));return e&&i.push(0),i},Rr=t=>t&&t[t.length-1],Gs=t=>{let e;for(let i of t)(!e||i.presentationTimestamp>e.presentationTimestamp)&&(e=i);return e},Ae=(t,e,i=!0)=>{let r=t*e;return i?Math.round(r):r},Aa=t=>{let e=t*(Math.PI/180),i=Math.cos(e),r=Math.sin(e);return[i,r,0,-r,i,0,0,0,1]},Ia=Aa(0),Ca=t=>[_e(t[0]),_e(t[1]),Ds(t[2]),_e(t[3]),_e(t[4]),Ds(t[5]),_e(t[6]),_e(t[7]),Ds(t[8])],si=t=>!t||typeof t!="object"?t:Array.isArray(t)?t.map(si):Object.fromEntries(Object.entries(t).map(([e,i])=>[e,si(i)])),Dt=t=>t>=0&&t<2**32,Z=(t,e,i)=>({type:t,contents:e&&new Uint8Array(e.flat(10)),children:i}),X=(t,e,i,r,n)=>Z(t,[J(e),_a(i),r??[]],n),mf=t=>{let e=512;return t.fragmented?Z("ftyp",[me("iso5"),F(e),me("iso5"),me("iso6"),me("mp41")]):Z("ftyp",[me("isom"),F(e),me("isom"),t.holdsAvc?me("avc1"):[],me("mp41")])},Es=t=>({type:"mdat",largeSize:t}),df=t=>({type:"free",size:t}),Sr=(t,e,i=!1)=>Z("moov",null,[pf(e,t),...t.map(r=>gf(r,e)),i?jf(t):null]),pf=(t,e)=>{let i=Ae(Math.max(0,...e.filter(s=>s.samples.length>0).map(s=>{let l=Gs(s.samples);return l.presentationTimestamp+l.duration})),Os),r=Math.max(...e.map(s=>s.id))+1,n=!Dt(t)||!Dt(i),o=n?st:F;return X("mvhd",+n,0,[o(t),o(t),F(Os),o(i),_e(1),Vs(1),Array(10).fill(0),Ca(Ia),Array(24).fill(0),F(r)])},gf=(t,e)=>Z("trak",null,[vf(t,e),xf(t,e)]),vf=(t,e)=>{let i=Gs(t.samples),r=Ae(i?i.presentationTimestamp+i.duration:0,Os),n=!Dt(e)||!Dt(r),o=n?st:F,s;return t.info.type==="video"?s=typeof t.info.rotation=="number"?Aa(t.info.rotation):t.info.rotation:s=Ia,X("tkhd",+n,3,[o(e),o(e),F(t.id),F(0),o(r),Array(8).fill(0),G(0),G(0),Vs(t.info.type==="audio"?1:0),G(0),Ca(s),_e(t.info.type==="video"?t.info.width:0),_e(t.info.type==="video"?t.info.height:0)])},xf=(t,e)=>Z("mdia",null,[yf(t,e),bf(t.info.type==="video"?"vide":"soun"),Tf(t)]),yf=(t,e)=>{let i=Gs(t.samples),r=Ae(i?i.presentationTimestamp+i.duration:0,t.timescale),n=!Dt(e)||!Dt(r),o=n?st:F;return X("mdhd",+n,0,[o(e),o(e),F(t.timescale),o(r),G(21956),G(0)])},bf=t=>X("hdlr",0,0,[me("mhlr"),me(t),F(0),F(0),F(0),me("mp4-muxer-hdlr",!0)]),Tf=t=>Z("minf",null,[t.info.type==="video"?wf():Sf(),_f(),Cf(t)]),wf=()=>X("vmhd",0,1,[G(0),G(0),G(0),G(0)]),Sf=()=>X("smhd",0,0,[G(0),G(0)]),_f=()=>Z("dinf",null,[Af()]),Af=()=>X("dref",0,0,[F(1)],[If()]),If=()=>X("url ",0,1),Cf=t=>{let e=t.compositionTimeOffsetTable.length>1||t.compositionTimeOffsetTable.some(i=>i.sampleCompositionTimeOffset!==0);return Z("stbl",null,[Rf(t),Hf(t),Wf(t),Vf(t),Gf(t),qf(t),e?$f(t):null])},Rf=t=>X("stsd",0,0,[F(1)],[t.info.type==="video"?Pf(rh[t.info.codec],t):kf(nh[t.info.codec],t)]),Pf=(t,e)=>Z(t,[Array(6).fill(0),G(1),G(0),G(0),Array(12).fill(0),G(e.info.width),G(e.info.height),F(4718592),F(4718592),F(0),G(1),Array(32).fill(0),G(24),ff(65535)],[sh[e.info.codec](e),e.info.decoderConfig.colorSpace?Ef(e):null]),Mf={bt709:1,bt470bg:5,smpte170m:6},Ff={bt709:1,smpte170m:6,"iec61966-2-1":13},Df={rgb:0,bt709:1,bt470bg:5,smpte170m:6},Ef=t=>Z("colr",[me("nclx"),G(Mf[t.info.decoderConfig.colorSpace.primaries]),G(Ff[t.info.decoderConfig.colorSpace.transfer]),G(Df[t.info.decoderConfig.colorSpace.matrix]),J((t.info.decoderConfig.colorSpace.fullRange?1:0)<<7)]),Bf=t=>t.info.decoderConfig&&Z("avcC",[...new Uint8Array(t.info.decoderConfig.description)]),Nf=t=>t.info.decoderConfig&&Z("hvcC",[...new Uint8Array(t.info.decoderConfig.description)]),Of=t=>{if(!t.info.decoderConfig)return null;let e=t.info.decoderConfig;if(!e.colorSpace)throw new Error("'colorSpace' is required in the decoder config for VP9.");let i=e.codec.split("."),r=Number(i[1]),n=Number(i[2]),l=(Number(i[3])<<4)+(0<<1)+Number(e.colorSpace.fullRange);return X("vpcC",1,0,[J(r),J(n),J(l),J(2),J(2),J(2),G(0)])},zf=()=>{let i=(1<<7)+1;return Z("av1C",[i,0,0,0])},kf=(t,e)=>Z(t,[Array(6).fill(0),G(1),G(0),G(0),F(0),G(e.info.numberOfChannels),G(16),G(0),G(0),_e(e.info.sampleRate)],[oh[e.info.codec](e)]),Lf=t=>{let e=new Uint8Array(t.info.decoderConfig.description);return X("esds",0,0,[F(58753152),J(32+e.byteLength),G(1),J(0),F(75530368),J(18+e.byteLength),J(64),J(21),_a(0),F(130071),F(130071),F(92307584),J(e.byteLength),...e,F(109084800),J(1),J(2)])},Uf=t=>{let e=3840,i=0,r=t.info.decoderConfig?.description;if(r){if(r.byteLength<18)throw new TypeError("Invalid decoder description provided for Opus; must be at least 18 bytes long.");let n=ArrayBuffer.isView(r)?new DataView(r.buffer,r.byteOffset,r.byteLength):new DataView(r);e=n.getUint16(10,!0),i=n.getInt16(14,!0)}return Z("dOps",[J(0),J(t.info.numberOfChannels),G(e),F(t.info.sampleRate),Vs(i),J(0)])},Hf=t=>X("stts",0,0,[F(t.timeToSampleTable.length),t.timeToSampleTable.map(e=>[F(e.sampleCount),F(e.sampleDelta)])]),Wf=t=>{if(t.samples.every(i=>i.type==="key"))return null;let e=[...t.samples.entries()].filter(([,i])=>i.type==="key");return X("stss",0,0,[F(e.length),e.map(([i])=>F(i+1))])},Vf=t=>X("stsc",0,0,[F(t.compactlyCodedChunkTable.length),t.compactlyCodedChunkTable.map(e=>[F(e.firstChunk),F(e.samplesPerChunk),F(1)])]),Gf=t=>X("stsz",0,0,[F(0),F(t.samples.length),t.samples.map(e=>F(e.size))]),qf=t=>t.finalizedChunks.length>0&&Rr(t.finalizedChunks).offset>=2**32?X("co64",0,0,[F(t.finalizedChunks.length),t.finalizedChunks.map(e=>st(e.offset))]):X("stco",0,0,[F(t.finalizedChunks.length),t.finalizedChunks.map(e=>F(e.offset))]),$f=t=>X("ctts",0,0,[F(t.compositionTimeOffsetTable.length),t.compositionTimeOffsetTable.map(e=>[F(e.sampleCount),F(e.sampleCompositionTimeOffset)])]),jf=t=>Z("mvex",null,t.map(Yf)),Yf=t=>X("trex",0,0,[F(t.id),F(1),F(0),F(0),F(0)]),Sa=(t,e)=>Z("moof",null,[Xf(t),...e.map(Qf)]),Xf=t=>X("mfhd",0,0,[F(t)]),Ra=t=>{let e=0,i=0,r=0,n=0,o=t.type==="delta";return i|=+o,o?e|=1:e|=2,e<<24|i<<16|r<<8|n},Qf=t=>Z("traf",null,[Kf(t),Zf(t),Jf(t)]),Kf=t=>{let e=0;e|=8,e|=16,e|=32,e|=131072;let i=t.currentChunk.samples[1]??t.currentChunk.samples[0],r={duration:i.timescaleUnitsToNextSample,size:i.size,flags:Ra(i)};return X("tfhd",0,e,[F(t.id),F(r.duration),F(r.size),F(r.flags)])},Zf=t=>X("tfdt",1,0,[st(Ae(t.currentChunk.startTimestamp,t.timescale))]),Jf=t=>{let e=t.currentChunk.samples.map(x=>x.timescaleUnitsToNextSample),i=t.currentChunk.samples.map(x=>x.size),r=t.currentChunk.samples.map(Ra),n=t.currentChunk.samples.map(x=>Ae(x.presentationTimestamp-x.decodeTimestamp,t.timescale)),o=new Set(e),s=new Set(i),l=new Set(r),c=new Set(n),h=l.size===2&&r[0]!==r[1],f=o.size>1,u=s.size>1,a=!h&&l.size>1,d=c.size>1||[...c].some(x=>x!==0),g=0;return g|=1,g|=4*+h,g|=256*+f,g|=512*+u,g|=1024*+a,g|=2048*+d,X("trun",1,g,[F(t.currentChunk.samples.length),F(t.currentChunk.offset-t.currentChunk.moofOffset||0),h?F(r[0]):[],t.currentChunk.samples.map((x,m)=>[f?F(e[m]):[],u?F(i[m]):[],a?F(r[m]):[],d?hf(n[m]):[]])])},eh=t=>Z("mfra",null,[...t.map(th),ih()]),th=(t,e)=>X("tfra",1,0,[F(t.id),F(63),F(t.finalizedChunks.length),t.finalizedChunks.map(r=>[st(Ae(r.startTimestamp,t.timescale)),st(r.moofOffset),F(e+1),F(1),F(1)])]),ih=()=>X("mfro",0,0,[F(0)]),rh={avc:"avc1",hevc:"hvc1",vp9:"vp09",av1:"av01"},sh={avc:Bf,hevc:Nf,vp9:Of,av1:zf},nh={aac:"mp4a",opus:"Opus"},oh={aac:Lf,opus:Uf};var Br=class{},Pa=class extends Br{constructor(){super(...arguments),this.buffer=null}},Ma=class extends Br{constructor(t){if(super(),this.options=t,typeof t!="object")throw new TypeError("StreamTarget requires an options object to be passed to its constructor.");if(t.onData){if(typeof t.onData!="function")throw new TypeError("options.onData, when provided, must be a function.");if(t.onData.length<2)throw new TypeError("options.onData, when provided, must be a function that takes in at least two arguments (data and position). Ignoring the position argument, which specifies the byte offset at which the data is to be written, can lead to broken outputs.")}if(t.chunked!==void 0&&typeof t.chunked!="boolean")throw new TypeError("options.chunked, when provided, must be a boolean.");if(t.chunkSize!==void 0&&(!Number.isInteger(t.chunkSize)||t.chunkSize<1024))throw new TypeError("options.chunkSize, when provided, must be an integer and not smaller than 1024.")}},ah=class extends Br{constructor(t,e){if(super(),this.stream=t,this.options=e,!(t instanceof FileSystemWritableFileStream))throw new TypeError("FileSystemWritableFileStreamTarget requires a FileSystemWritableFileStream instance.");if(e!==void 0&&typeof e!="object")throw new TypeError("FileSystemWritableFileStreamTarget's options, when provided, must be an object.");if(e&&e.chunkSize!==void 0&&(!Number.isInteger(e.chunkSize)||e.chunkSize<=0))throw new TypeError("options.chunkSize, when provided, must be a positive integer")}},Je,Pt,Fa=class{constructor(){this.pos=0,O(this,Je,new Uint8Array(8)),O(this,Pt,new DataView(b(this,Je).buffer)),this.offsets=new WeakMap}seek(t){this.pos=t}writeU32(t){b(this,Pt).setUint32(0,t,!1),this.write(b(this,Je).subarray(0,4))}writeU64(t){b(this,Pt).setUint32(0,Math.floor(t/2**32),!1),b(this,Pt).setUint32(4,t,!1),this.write(b(this,Je).subarray(0,8))}writeAscii(t){for(let e=0;e<t.length;e++)b(this,Pt).setUint8(e%8,t.charCodeAt(e)),e%8===7&&this.write(b(this,Je));t.length%8!==0&&this.write(b(this,Je).subarray(0,t.length%8))}writeBox(t){if(this.offsets.set(t,this.pos),t.contents&&!t.children)this.writeBoxHeader(t,t.size??t.contents.byteLength+8),this.write(t.contents);else{let e=this.pos;if(this.writeBoxHeader(t,0),t.contents&&this.write(t.contents),t.children)for(let n of t.children)n&&this.writeBox(n);let i=this.pos,r=t.size??i-e;this.seek(e),this.writeBoxHeader(t,r),this.seek(i)}}writeBoxHeader(t,e){this.writeU32(t.largeSize?1:e),this.writeAscii(t.type),t.largeSize&&this.writeU64(e)}measureBoxHeader(t){return 8+(t.largeSize?8:0)}patchBox(t){let e=this.pos;this.seek(this.offsets.get(t)),this.writeBox(t),this.seek(e)}measureBox(t){if(t.contents&&!t.children)return this.measureBoxHeader(t)+t.contents.byteLength;{let e=this.measureBoxHeader(t);if(t.contents&&(e+=t.contents.byteLength),t.children)for(let i of t.children)i&&(e+=this.measureBox(i));return e}}};Je=new WeakMap;Pt=new WeakMap;var _r,rt,ci,ii,Ar,Bs,lh=class extends Fa{constructor(t){super(),O(this,Ar),O(this,_r,void 0),O(this,rt,new ArrayBuffer(2**16)),O(this,ci,new Uint8Array(b(this,rt))),O(this,ii,0),te(this,_r,t)}write(t){L(this,Ar,Bs).call(this,this.pos+t.byteLength),b(this,ci).set(t,this.pos),this.pos+=t.byteLength,te(this,ii,Math.max(b(this,ii),this.pos))}finalize(){L(this,Ar,Bs).call(this,this.pos),b(this,_r).buffer=b(this,rt).slice(0,Math.max(b(this,ii),this.pos))}};_r=new WeakMap;rt=new WeakMap;ci=new WeakMap;ii=new WeakMap;Ar=new WeakSet;Bs=function(t){let e=b(this,rt).byteLength;for(;e<t;)e*=2;if(e===b(this,rt).byteLength)return;let i=new ArrayBuffer(e),r=new Uint8Array(i);r.set(b(this,ci),0),te(this,rt,i),te(this,ci,r)};var ch=2**24,uh=2,ni,et,ri,Me,fe,Pr,Ns,qs,Da,$s,Ea,oi,Mr,js=class extends Fa{constructor(t){super(),O(this,Pr),O(this,qs),O(this,$s),O(this,oi),O(this,ni,void 0),O(this,et,[]),O(this,ri,void 0),O(this,Me,void 0),O(this,fe,[]),te(this,ni,t),te(this,ri,t.options?.chunked??!1),te(this,Me,t.options?.chunkSize??ch)}write(t){b(this,et).push({data:t.slice(),start:this.pos}),this.pos+=t.byteLength}flush(){if(b(this,et).length===0)return;let t=[],e=[...b(this,et)].sort((i,r)=>i.start-r.start);t.push({start:e[0].start,size:e[0].data.byteLength});for(let i=1;i<e.length;i++){let r=t[t.length-1],n=e[i];n.start<=r.start+r.size?r.size=Math.max(r.size,n.start+n.data.byteLength-r.start):t.push({start:n.start,size:n.data.byteLength})}for(let i of t){i.data=new Uint8Array(i.size);for(let r of b(this,et))i.start<=r.start&&r.start<i.start+i.size&&i.data.set(r.data,r.start-i.start);b(this,ri)?(L(this,Pr,Ns).call(this,i.data,i.start),L(this,oi,Mr).call(this)):b(this,ni).options.onData?.(i.data,i.start)}b(this,et).length=0}finalize(){b(this,ri)&&L(this,oi,Mr).call(this,!0)}};ni=new WeakMap;et=new WeakMap;ri=new WeakMap;Me=new WeakMap;fe=new WeakMap;Pr=new WeakSet;Ns=function(t,e){let i=b(this,fe).findIndex(l=>l.start<=e&&e<l.start+b(this,Me));i===-1&&(i=L(this,$s,Ea).call(this,e));let r=b(this,fe)[i],n=e-r.start,o=t.subarray(0,Math.min(b(this,Me)-n,t.byteLength));r.data.set(o,n);let s={start:n,end:n+o.byteLength};if(L(this,qs,Da).call(this,r,s),r.written[0].start===0&&r.written[0].end===b(this,Me)&&(r.shouldFlush=!0),b(this,fe).length>uh){for(let l=0;l<b(this,fe).length-1;l++)b(this,fe)[l].shouldFlush=!0;L(this,oi,Mr).call(this)}o.byteLength<t.byteLength&&L(this,Pr,Ns).call(this,t.subarray(o.byteLength),e+o.byteLength)};qs=new WeakSet;Da=function(t,e){let i=0,r=t.written.length-1,n=-1;for(;i<=r;){let o=Math.floor(i+(r-i+1)/2);t.written[o].start<=e.start?(i=o+1,n=o):r=o-1}for(t.written.splice(n+1,0,e),(n===-1||t.written[n].end<e.start)&&n++;n<t.written.length-1&&t.written[n].end>=t.written[n+1].start;)t.written[n].end=Math.max(t.written[n].end,t.written[n+1].end),t.written.splice(n+1,1)};$s=new WeakSet;Ea=function(t){let i={start:Math.floor(t/b(this,Me))*b(this,Me),data:new Uint8Array(b(this,Me)),written:[],shouldFlush:!1};return b(this,fe).push(i),b(this,fe).sort((r,n)=>r.start-n.start),b(this,fe).indexOf(i)};oi=new WeakSet;Mr=function(t=!1){for(let e=0;e<b(this,fe).length;e++){let i=b(this,fe)[e];if(!(!i.shouldFlush&&!t)){for(let r of i.written)b(this,ni).options.onData?.(i.data.subarray(r.start,r.end),i.start+r.start);b(this,fe).splice(e--,1)}}};var fh=class extends js{constructor(t){super(new Ma({onData:(e,i)=>t.stream.write({type:"write",data:e,position:i}),chunked:!0,chunkSize:t.options?.chunkSize}))}},Os=1e3,hh=["avc","hevc","vp9","av1"],mh=["aac","opus"],dh=2082844800,ph=["strict","offset","cross-track-offset"],E,B,Fr,ue,re,ee,Mt,Ft,Ys,tt,it,ai,zs,Ba,ks,Na,Xs,Oa,Ls,za,Qs,ka,Ir,Us,Se,Pe,Ks,La,li,Dr,Er,Zs,Et,ui,Cr,Hs,gh=class{constructor(t){if(O(this,zs),O(this,ks),O(this,Xs),O(this,Ls),O(this,Qs),O(this,Ir),O(this,Se),O(this,Ks),O(this,li),O(this,Er),O(this,Et),O(this,Cr),O(this,E,void 0),O(this,B,void 0),O(this,Fr,void 0),O(this,ue,void 0),O(this,re,null),O(this,ee,null),O(this,Mt,Math.floor(Date.now()/1e3)+dh),O(this,Ft,[]),O(this,Ys,1),O(this,tt,[]),O(this,it,[]),O(this,ai,!1),L(this,zs,Ba).call(this,t),t.video=si(t.video),t.audio=si(t.audio),t.fastStart=si(t.fastStart),this.target=t.target,te(this,E,{firstTimestampBehavior:"strict",...t}),t.target instanceof Pa)te(this,B,new lh(t.target));else if(t.target instanceof Ma)te(this,B,new js(t.target));else if(t.target instanceof ah)te(this,B,new fh(t.target));else throw new Error(`Invalid target: ${t.target}`);L(this,Ls,za).call(this),L(this,ks,Na).call(this)}addVideoChunk(t,e,i,r){if(!(t instanceof EncodedVideoChunk))throw new TypeError("addVideoChunk's first argument (sample) must be of type EncodedVideoChunk.");if(e&&typeof e!="object")throw new TypeError("addVideoChunk's second argument (meta), when provided, must be an object.");if(i!==void 0&&(!Number.isFinite(i)||i<0))throw new TypeError("addVideoChunk's third argument (timestamp), when provided, must be a non-negative real number.");if(r!==void 0&&!Number.isFinite(r))throw new TypeError("addVideoChunk's fourth argument (compositionTimeOffset), when provided, must be a real number.");let n=new Uint8Array(t.byteLength);t.copyTo(n),this.addVideoChunkRaw(n,t.type,i??t.timestamp,t.duration,e,r)}addVideoChunkRaw(t,e,i,r,n,o){if(!(t instanceof Uint8Array))throw new TypeError("addVideoChunkRaw's first argument (data) must be an instance of Uint8Array.");if(e!=="key"&&e!=="delta")throw new TypeError("addVideoChunkRaw's second argument (type) must be either 'key' or 'delta'.");if(!Number.isFinite(i)||i<0)throw new TypeError("addVideoChunkRaw's third argument (timestamp) must be a non-negative real number.");if(!Number.isFinite(r)||r<0)throw new TypeError("addVideoChunkRaw's fourth argument (duration) must be a non-negative real number.");if(n&&typeof n!="object")throw new TypeError("addVideoChunkRaw's fifth argument (meta), when provided, must be an object.");if(o!==void 0&&!Number.isFinite(o))throw new TypeError("addVideoChunkRaw's sixth argument (compositionTimeOffset), when provided, must be a real number.");if(L(this,Cr,Hs).call(this),!b(this,E).video)throw new Error("No video track declared.");if(typeof b(this,E).fastStart=="object"&&b(this,re).samples.length===b(this,E).fastStart.expectedVideoChunks)throw new Error(`Cannot add more video chunks than specified in 'fastStart' (${b(this,E).fastStart.expectedVideoChunks}).`);let s=L(this,Ir,Us).call(this,b(this,re),t,e,i,r,n,o);if(b(this,E).fastStart==="fragmented"&&b(this,ee)){for(;b(this,it).length>0&&b(this,it)[0].decodeTimestamp<=s.decodeTimestamp;){let l=b(this,it).shift();L(this,Se,Pe).call(this,b(this,ee),l)}s.decodeTimestamp<=b(this,ee).lastDecodeTimestamp?L(this,Se,Pe).call(this,b(this,re),s):b(this,tt).push(s)}else L(this,Se,Pe).call(this,b(this,re),s)}addAudioChunk(t,e,i){if(!(t instanceof EncodedAudioChunk))throw new TypeError("addAudioChunk's first argument (sample) must be of type EncodedAudioChunk.");if(e&&typeof e!="object")throw new TypeError("addAudioChunk's second argument (meta), when provided, must be an object.");if(i!==void 0&&(!Number.isFinite(i)||i<0))throw new TypeError("addAudioChunk's third argument (timestamp), when provided, must be a non-negative real number.");let r=new Uint8Array(t.byteLength);t.copyTo(r),this.addAudioChunkRaw(r,t.type,i??t.timestamp,t.duration,e)}addAudioChunkRaw(t,e,i,r,n){if(!(t instanceof Uint8Array))throw new TypeError("addAudioChunkRaw's first argument (data) must be an instance of Uint8Array.");if(e!=="key"&&e!=="delta")throw new TypeError("addAudioChunkRaw's second argument (type) must be either 'key' or 'delta'.");if(!Number.isFinite(i)||i<0)throw new TypeError("addAudioChunkRaw's third argument (timestamp) must be a non-negative real number.");if(!Number.isFinite(r)||r<0)throw new TypeError("addAudioChunkRaw's fourth argument (duration) must be a non-negative real number.");if(n&&typeof n!="object")throw new TypeError("addAudioChunkRaw's fifth argument (meta), when provided, must be an object.");if(L(this,Cr,Hs).call(this),!b(this,E).audio)throw new Error("No audio track declared.");if(typeof b(this,E).fastStart=="object"&&b(this,ee).samples.length===b(this,E).fastStart.expectedAudioChunks)throw new Error(`Cannot add more audio chunks than specified in 'fastStart' (${b(this,E).fastStart.expectedAudioChunks}).`);let o=L(this,Ir,Us).call(this,b(this,ee),t,e,i,r,n);if(b(this,E).fastStart==="fragmented"&&b(this,re)){for(;b(this,tt).length>0&&b(this,tt)[0].decodeTimestamp<=o.decodeTimestamp;){let s=b(this,tt).shift();L(this,Se,Pe).call(this,b(this,re),s)}o.decodeTimestamp<=b(this,re).lastDecodeTimestamp?L(this,Se,Pe).call(this,b(this,ee),o):b(this,it).push(o)}else L(this,Se,Pe).call(this,b(this,ee),o)}finalize(){if(b(this,ai))throw new Error("Cannot finalize a muxer more than once.");if(b(this,E).fastStart==="fragmented"){for(let e of b(this,tt))L(this,Se,Pe).call(this,b(this,re),e);for(let e of b(this,it))L(this,Se,Pe).call(this,b(this,ee),e);L(this,Er,Zs).call(this,!1)}else b(this,re)&&L(this,li,Dr).call(this,b(this,re)),b(this,ee)&&L(this,li,Dr).call(this,b(this,ee));let t=[b(this,re),b(this,ee)].filter(Boolean);if(b(this,E).fastStart==="in-memory"){let e;for(let r=0;r<2;r++){let n=Sr(t,b(this,Mt)),o=b(this,B).measureBox(n);e=b(this,B).measureBox(b(this,ue));let s=b(this,B).pos+o+e;for(let l of b(this,Ft)){l.offset=s;for(let{data:c}of l.samples)s+=c.byteLength,e+=c.byteLength}if(s<2**32)break;e>=2**32&&(b(this,ue).largeSize=!0)}let i=Sr(t,b(this,Mt));b(this,B).writeBox(i),b(this,ue).size=e,b(this,B).writeBox(b(this,ue));for(let r of b(this,Ft))for(let n of r.samples)b(this,B).write(n.data),n.data=null}else if(b(this,E).fastStart==="fragmented"){let e=b(this,B).pos,i=eh(t);b(this,B).writeBox(i);let r=b(this,B).pos-e;b(this,B).seek(b(this,B).pos-4),b(this,B).writeU32(r)}else{let e=b(this,B).offsets.get(b(this,ue)),i=b(this,B).pos-e;b(this,ue).size=i,b(this,ue).largeSize=i>=2**32,b(this,B).patchBox(b(this,ue));let r=Sr(t,b(this,Mt));if(typeof b(this,E).fastStart=="object"){b(this,B).seek(b(this,Fr)),b(this,B).writeBox(r);let n=e-b(this,B).pos;b(this,B).writeBox(df(n))}else b(this,B).writeBox(r)}L(this,Et,ui).call(this),b(this,B).finalize(),te(this,ai,!0)}};E=new WeakMap;B=new WeakMap;Fr=new WeakMap;ue=new WeakMap;re=new WeakMap;ee=new WeakMap;Mt=new WeakMap;Ft=new WeakMap;Ys=new WeakMap;tt=new WeakMap;it=new WeakMap;ai=new WeakMap;zs=new WeakSet;Ba=function(t){if(typeof t!="object")throw new TypeError("The muxer requires an options object to be passed to its constructor.");if(!(t.target instanceof Br))throw new TypeError("The target must be provided and an instance of Target.");if(t.video){if(!hh.includes(t.video.codec))throw new TypeError(`Unsupported video codec: ${t.video.codec}`);if(!Number.isInteger(t.video.width)||t.video.width<=0)throw new TypeError(`Invalid video width: ${t.video.width}. Must be a positive integer.`);if(!Number.isInteger(t.video.height)||t.video.height<=0)throw new TypeError(`Invalid video height: ${t.video.height}. Must be a positive integer.`);let e=t.video.rotation;if(typeof e=="number"&&![0,90,180,270].includes(e))throw new TypeError(`Invalid video rotation: ${e}. Has to be 0, 90, 180 or 270.`);if(Array.isArray(e)&&(e.length!==9||e.some(i=>typeof i!="number")))throw new TypeError(`Invalid video transformation matrix: ${e.join()}`);if(t.video.frameRate!==void 0&&(!Number.isInteger(t.video.frameRate)||t.video.frameRate<=0))throw new TypeError(`Invalid video frame rate: ${t.video.frameRate}. Must be a positive integer.`)}if(t.audio){if(!mh.includes(t.audio.codec))throw new TypeError(`Unsupported audio codec: ${t.audio.codec}`);if(!Number.isInteger(t.audio.numberOfChannels)||t.audio.numberOfChannels<=0)throw new TypeError(`Invalid number of audio channels: ${t.audio.numberOfChannels}. Must be a positive integer.`);if(!Number.isInteger(t.audio.sampleRate)||t.audio.sampleRate<=0)throw new TypeError(`Invalid audio sample rate: ${t.audio.sampleRate}. Must be a positive integer.`)}if(t.firstTimestampBehavior&&!ph.includes(t.firstTimestampBehavior))throw new TypeError(`Invalid first timestamp behavior: ${t.firstTimestampBehavior}`);if(typeof t.fastStart=="object"){if(t.video){if(t.fastStart.expectedVideoChunks===void 0)throw new TypeError("'fastStart' is an object but is missing property 'expectedVideoChunks'.");if(!Number.isInteger(t.fastStart.expectedVideoChunks)||t.fastStart.expectedVideoChunks<0)throw new TypeError("'expectedVideoChunks' must be a non-negative integer.")}if(t.audio){if(t.fastStart.expectedAudioChunks===void 0)throw new TypeError("'fastStart' is an object but is missing property 'expectedAudioChunks'.");if(!Number.isInteger(t.fastStart.expectedAudioChunks)||t.fastStart.expectedAudioChunks<0)throw new TypeError("'expectedAudioChunks' must be a non-negative integer.")}}else if(![!1,"in-memory","fragmented"].includes(t.fastStart))throw new TypeError("'fastStart' option must be false, 'in-memory', 'fragmented' or an object.");if(t.minFragmentDuration!==void 0&&(!Number.isFinite(t.minFragmentDuration)||t.minFragmentDuration<0))throw new TypeError("'minFragmentDuration' must be a non-negative number.")};ks=new WeakSet;Na=function(){if(b(this,B).writeBox(mf({holdsAvc:b(this,E).video?.codec==="avc",fragmented:b(this,E).fastStart==="fragmented"})),te(this,Fr,b(this,B).pos),b(this,E).fastStart==="in-memory")te(this,ue,Es(!1));else if(b(this,E).fastStart!=="fragmented"){if(typeof b(this,E).fastStart=="object"){let t=L(this,Xs,Oa).call(this);b(this,B).seek(b(this,B).pos+t)}te(this,ue,Es(!0)),b(this,B).writeBox(b(this,ue))}L(this,Et,ui).call(this)};Xs=new WeakSet;Oa=function(){if(typeof b(this,E).fastStart!="object")return;let t=0,e=[b(this,E).fastStart.expectedVideoChunks,b(this,E).fastStart.expectedAudioChunks];for(let i of e)i&&(t+=8*Math.ceil(2/3*i),t+=4*i,t+=12*Math.ceil(2/3*i),t+=4*i,t+=8*i);return t+=4096,t};Ls=new WeakSet;za=function(){if(b(this,E).video&&te(this,re,{id:1,info:{type:"video",codec:b(this,E).video.codec,width:b(this,E).video.width,height:b(this,E).video.height,rotation:b(this,E).video.rotation??0,decoderConfig:null},timescale:b(this,E).video.frameRate??57600,samples:[],finalizedChunks:[],currentChunk:null,firstDecodeTimestamp:void 0,lastDecodeTimestamp:-1,timeToSampleTable:[],compositionTimeOffsetTable:[],lastTimescaleUnits:null,lastSample:null,compactlyCodedChunkTable:[]}),b(this,E).audio&&(te(this,ee,{id:b(this,E).video?2:1,info:{type:"audio",codec:b(this,E).audio.codec,numberOfChannels:b(this,E).audio.numberOfChannels,sampleRate:b(this,E).audio.sampleRate,decoderConfig:null},timescale:b(this,E).audio.sampleRate,samples:[],finalizedChunks:[],currentChunk:null,firstDecodeTimestamp:void 0,lastDecodeTimestamp:-1,timeToSampleTable:[],compositionTimeOffsetTable:[],lastTimescaleUnits:null,lastSample:null,compactlyCodedChunkTable:[]}),b(this,E).audio.codec==="aac")){let t=L(this,Qs,ka).call(this,2,b(this,E).audio.sampleRate,b(this,E).audio.numberOfChannels);b(this,ee).info.decoderConfig={codec:b(this,E).audio.codec,description:t,numberOfChannels:b(this,E).audio.numberOfChannels,sampleRate:b(this,E).audio.sampleRate}}};Qs=new WeakSet;ka=function(t,e,i){let n=[96e3,88200,64e3,48e3,44100,32e3,24e3,22050,16e3,12e3,11025,8e3,7350].indexOf(e),o=i,s="";s+=t.toString(2).padStart(5,"0"),s+=n.toString(2).padStart(4,"0"),n===15&&(s+=e.toString(2).padStart(24,"0")),s+=o.toString(2).padStart(4,"0");let l=Math.ceil(s.length/8)*8;s=s.padEnd(l,"0");let c=new Uint8Array(s.length/8);for(let h=0;h<s.length;h+=8)c[h/8]=parseInt(s.slice(h,h+8),2);return c};Ir=new WeakSet;Us=function(t,e,i,r,n,o,s){let l=r/1e6,c=(r-(s??0))/1e6,h=n/1e6,f=L(this,Ks,La).call(this,l,c,t);return l=f.presentationTimestamp,c=f.decodeTimestamp,o?.decoderConfig&&(t.info.decoderConfig===null?t.info.decoderConfig=o.decoderConfig:Object.assign(t.info.decoderConfig,o.decoderConfig)),{presentationTimestamp:l,decodeTimestamp:c,duration:h,data:e,size:e.byteLength,type:i,timescaleUnitsToNextSample:Ae(h,t.timescale)}};Se=new WeakSet;Pe=function(t,e){b(this,E).fastStart!=="fragmented"&&t.samples.push(e);let i=Ae(e.presentationTimestamp-e.decodeTimestamp,t.timescale);if(t.lastTimescaleUnits!==null){let n=Ae(e.decodeTimestamp,t.timescale,!1),o=Math.round(n-t.lastTimescaleUnits);if(t.lastTimescaleUnits+=o,t.lastSample.timescaleUnitsToNextSample=o,b(this,E).fastStart!=="fragmented"){let s=Rr(t.timeToSampleTable);s.sampleCount===1?(s.sampleDelta=o,s.sampleCount++):s.sampleDelta===o?s.sampleCount++:(s.sampleCount--,t.timeToSampleTable.push({sampleCount:2,sampleDelta:o}));let l=Rr(t.compositionTimeOffsetTable);l.sampleCompositionTimeOffset===i?l.sampleCount++:t.compositionTimeOffsetTable.push({sampleCount:1,sampleCompositionTimeOffset:i})}}else t.lastTimescaleUnits=0,b(this,E).fastStart!=="fragmented"&&(t.timeToSampleTable.push({sampleCount:1,sampleDelta:Ae(e.duration,t.timescale)}),t.compositionTimeOffsetTable.push({sampleCount:1,sampleCompositionTimeOffset:i}));t.lastSample=e;let r=!1;if(!t.currentChunk)r=!0;else{let n=e.presentationTimestamp-t.currentChunk.startTimestamp;if(b(this,E).fastStart==="fragmented"){let o=b(this,re)??b(this,ee),s=b(this,E).minFragmentDuration??1;t===o&&e.type==="key"&&n>=s&&(r=!0,L(this,Er,Zs).call(this))}else r=n>=.5}r&&(t.currentChunk&&L(this,li,Dr).call(this,t),t.currentChunk={startTimestamp:e.presentationTimestamp,samples:[]}),t.currentChunk.samples.push(e)};Ks=new WeakSet;La=function(t,e,i){let r=b(this,E).firstTimestampBehavior==="strict",n=i.lastDecodeTimestamp===-1;if(r&&n&&e!==0)throw new Error(`The first chunk for your media track must have a timestamp of 0 (received DTS=${e}).Non-zero first timestamps are often caused by directly piping frames or audio data from a MediaStreamTrack into the encoder. Their timestamps are typically relative to the age of thedocument, which is probably what you want.

If you want to offset all timestamps of a track such that the first one is zero, set firstTimestampBehavior: 'offset' in the options.
`);if(b(this,E).firstTimestampBehavior==="offset"||b(this,E).firstTimestampBehavior==="cross-track-offset"){i.firstDecodeTimestamp===void 0&&(i.firstDecodeTimestamp=e);let s;b(this,E).firstTimestampBehavior==="offset"?s=i.firstDecodeTimestamp:s=Math.min(b(this,re)?.firstDecodeTimestamp??1/0,b(this,ee)?.firstDecodeTimestamp??1/0),e-=s,t-=s}if(e<i.lastDecodeTimestamp)throw new Error(`Timestamps must be monotonically increasing (DTS went from ${i.lastDecodeTimestamp*1e6} to ${e*1e6}).`);return i.lastDecodeTimestamp=e,{presentationTimestamp:t,decodeTimestamp:e}};li=new WeakSet;Dr=function(t){if(b(this,E).fastStart==="fragmented")throw new Error("Can't finalize individual chunks if 'fastStart' is set to 'fragmented'.");if(t.currentChunk){if(t.finalizedChunks.push(t.currentChunk),b(this,Ft).push(t.currentChunk),(t.compactlyCodedChunkTable.length===0||Rr(t.compactlyCodedChunkTable).samplesPerChunk!==t.currentChunk.samples.length)&&t.compactlyCodedChunkTable.push({firstChunk:t.finalizedChunks.length,samplesPerChunk:t.currentChunk.samples.length}),b(this,E).fastStart==="in-memory"){t.currentChunk.offset=0;return}t.currentChunk.offset=b(this,B).pos;for(let e of t.currentChunk.samples)b(this,B).write(e.data),e.data=null;L(this,Et,ui).call(this)}};Er=new WeakSet;Zs=function(t=!0){if(b(this,E).fastStart!=="fragmented")throw new Error("Can't finalize a fragment unless 'fastStart' is set to 'fragmented'.");let e=[b(this,re),b(this,ee)].filter(l=>l&&l.currentChunk);if(e.length===0)return;let i=uf(this,Ys)._++;if(i===1){let l=Sr(e,b(this,Mt),!0);b(this,B).writeBox(l)}let r=b(this,B).pos,n=Sa(i,e);b(this,B).writeBox(n);{let l=Es(!1),c=0;for(let f of e)for(let u of f.currentChunk.samples)c+=u.size;let h=b(this,B).measureBox(l)+c;h>=2**32&&(l.largeSize=!0,h=b(this,B).measureBox(l)+c),l.size=h,b(this,B).writeBox(l)}for(let l of e){l.currentChunk.offset=b(this,B).pos,l.currentChunk.moofOffset=r;for(let c of l.currentChunk.samples)b(this,B).write(c.data),c.data=null}let o=b(this,B).pos;b(this,B).seek(b(this,B).offsets.get(n));let s=Sa(i,e);b(this,B).writeBox(s),b(this,B).seek(o);for(let l of e)l.finalizedChunks.push(l.currentChunk),b(this,Ft).push(l.currentChunk),l.currentChunk=null;t&&L(this,Et,ui).call(this)};Et=new WeakSet;ui=function(){b(this,B)instanceof js&&b(this,B).flush()};Cr=new WeakSet;Hs=function(){if(b(this,ai))throw new Error("Cannot add new video or audio chunks after the file has been finalized.")};export{Pa as ArrayBufferTarget,Fs as DenoiseMaterial,gh as Muxer,ei as ProceduralEquirectTexture,Ms as WebGLPathTracer};
