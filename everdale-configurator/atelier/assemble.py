"""Concatenate Remotion's chapter outputs and encode a small, on-demand site introduction."""
from pathlib import Path
import sys,subprocess
root=Path(sys.argv[1]).resolve()
order=['cottage-48','cambridge-30','craye-60','hampton-24','stafford-48','hamlet-30','cambridge-48','cottage-30','craye-48','stafford-24','hampton-30','cambridge-24','cottage-60']
hero='--hero' in sys.argv
if hero:order=order[:3]
files=[root/(key+'.mp4') for key in order]
assert all(f.is_file() and f.stat().st_size>5000 for f in files)
manifest=root/('intro.txt' if hero else 'index.txt')
manifest.write_text(''.join("file '"+f.name+"'\n" for f in files))
out=['-c','copy','-movflags','+faststart','../Vanity_Atelier_Film.mp4']
if hero:
 out=['-vf','scale=1024:576:flags=lanczos,setsar=1','-an','-c:v','libvpx-vp9','-crf','26','-b:v','1150k','-threads','3','-row-mt','1','-deadline','realtime','-cpu-used','5','public/assets/showroom/atelier.webm']
subprocess.run(['ffmpeg','-loglevel','error','-y','-threads','2','-f','concat','-safe','1','-i',str(manifest),*out],check=True)
