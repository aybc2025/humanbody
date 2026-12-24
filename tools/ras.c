#include <math.h>
#include <stdlib.h>
// orthographic z-buffer; v: n*3 (x right, y up, z towards viewer) in pixels
void ras(const float*v,const int*t,int nt,const unsigned char*col,int W,int H,float*zb,unsigned char*im){
 for(int i=0;i<nt;i++){const float*a=v+3*t[3*i],*b=v+3*t[3*i+1],*c=v+3*t[3*i+2];
  float ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=c[0]-a[0],wy=c[1]-a[1],wz=c[2]-a[2];
  float nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=sqrtf(nx*nx+ny*ny+nz*nz);if(l<1e-12f||fabsf(nz)<1e-9f)continue;
  float s=.25f+.75f*fabsf(nz)/l; 
  int x0=fmaxf(0,ceilf(fminf(a[0],fminf(b[0],c[0])))),x1=fminf(W-1,floorf(fmaxf(a[0],fmaxf(b[0],c[0]))));
  int y0=fmaxf(0,ceilf(fminf(a[1],fminf(b[1],c[1])))),y1=fminf(H-1,floorf(fmaxf(a[1],fmaxf(b[1],c[1]))));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x-a[0],py=y-a[1];float d=nz;float p=(px*wy-py*wx)/d,q=(ux*py-uy*px)/d;if(p<0||q<0||p+q>1)continue;
   float z=a[2]+p*uz+q*wz;int k=(H-1-y)*W+x;if(z>zb[k]){zb[k]=z;for(int j=0;j<3;j++)im[3*k+j]=col[3*i+j]*s;}}}}
