// Open Image Denoise 1.x for Linux builds of Cycles without a denoiser.
// Accept one packed RGB48LE frame from FFmpeg, return one RGB24 frame.
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <cmath>
#include <algorithm>
extern "C" {
void* oidnNewDevice(int); void oidnCommitDevice(void*);
void* oidnNewFilter(void*,const char*);
void oidnSetSharedFilterImage(void*, const char*, void*,int,size_t,size_t,size_t,size_t,size_t);
void oidnCommitFilter(void*);
void oidnExecuteFilter(void*);
int oidnGetDeviceError(void*,const char**);
void oidnReleaseDevice(void*);void oidnReleaseFilter(void*);
}
int main(int argc,char**argv){
 if(argc!=3)return 2;
 size_t w=std::atoi(argv[1]),h=std::atoi(argv[2]),n=w*h*3;
 std::vector<uint16_t> rgb(n);
 std::vector<float> in(n),out(n);std::vector<unsigned char> final(n);
 if(fread(rgb.data(),2,n,stdin)!=n)return 4;
 for(size_t i=0;i<n;i++)in[i]=std::pow(rgb[i]/65535.f,2.2f);
 auto d=oidnNewDevice(0);oidnCommitDevice(d);
 auto f=oidnNewFilter(d,"RT");
 oidnSetSharedFilterImage(f,"color",in.data(),3,w,h,0,0,0);
 oidnSetSharedFilterImage(f,"output",out.data(),3,w,h,0,0,0);
 oidnCommitFilter(f);oidnExecuteFilter(f);
 const char* err;if(oidnGetDeviceError(d,&err)){fprintf(stderr,"%s",err);return 5;}
 for(size_t i=0;i<n;i++)final[i]=std::lround(255.f*std::pow(std::clamp(out[i],0.f,1.f),1/2.2f));
 fwrite(final.data(),1,n,stdout);
 oidnReleaseFilter(f);oidnReleaseDevice(d);
}
