"""Render the animated Blender catalogue locally, with safe per-frame resume."""
from pathlib import Path
import argparse
import hashlib
import json
import shutil
import subprocess
import sys

here = Path(__file__).resolve().parent
project = here.parent
catalogue = json.loads((project / 'src/showroom/studio/data.json').read_text())
ids = [row['id'] for row in catalogue['rows']]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('scenes', type=Path, help='Scenes directory from the private archive')
parser.add_argument('output', type=Path, help='Directory for the native frames')
parser.add_argument('--blender', default='blender', help='Blender executable')
parser.add_argument('--gpu', choices=['CUDA', 'OPTIX', 'HIP', 'METAL', 'ONEAPI'])
parser.add_argument('--samples', type=int, default=256)
parser.add_argument('--width', type=int, default=3840)
parser.add_argument('--model', nargs='+', choices=ids, default=ids)
parser.add_argument('--proof', action='store_true', help='Render only both ends of each camera move')
parser.add_argument('--plan', action='store_true', help='Show missing frames without rendering')
parser.add_argument('--no-denoise', action='store_true', help='For builds without native denoising')
args = parser.parse_args()
if args.width < 320 or args.width % 32 or args.samples < 1:
    parser.error('Use a positive sample count and a width of at least 320 divisible by 32.')
scenes, root = args.scenes.resolve(), args.output.resolve()
modes = ('complete', 'cabinet', 'combo')
def frame_path(name, i):
    take, frame = divmod(i-1, 61)
    return root / (name+'-'+modes[take]) / ('%02d.jpg' % frame)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def complete(p):
    if not p.is_file() or p.stat().st_size < 1000:
        return False
    with p.open('rb') as src:
        if src.read(2) != b'\xff\xd8':
            return False
        src.seek(-2, 2)
        return src.read(2) == b'\xff\xd9'

jobs = []
for name in dict.fromkeys(args.model):
    scene = scenes / (name+'.blend')
    if not scene.is_file():
        parser.error('Missing scene '+str(scene))
    settings = dict(scene=digest(scene), script=digest(here/'master.py'),
                    width=args.width, samples=args.samples, denoise=not args.no_denoise)
    stamp = root / (name+'.settings.json')
    if stamp.exists():
        if json.loads(stamp.read_text()) != settings:
            parser.error('Incompatible files for '+name+'. Choose another output folder.')
    elif any((root / (name+'-'+m)).exists() for m in modes):
        parser.error('Unverified frames for '+name+'. Choose another output folder.')
    required = [1,61,62,122,123,183] if args.proof else range(1,184)
    needed = [i for i in required if not complete(frame_path(name,i))]
    for i in needed:
        if frame_path(name,i).exists():
            parser.error('Invalid JPEG, relocate it before retrying '+str(frame_path(name,i)))
    print(name, len(needed), 'of', len(required), 'frames pending', flush=True)
    if needed:
        jobs.append((scene,stamp,settings,needed))

print(sum(len(job[-1]) for job in jobs), 'frames to render', flush=True)
if args.plan or not jobs:
    sys.exit(0)
if not shutil.which(args.blender):
    parser.error('Use --blender with the installed Blender executable path.')
root.mkdir(exist_ok=True,parents=True)
for scene, stamp, settings, needed in jobs:
    if not stamp.exists():
        with stamp.open('x') as f:
            json.dump(settings,f,indent=2)
    cmd = [args.blender, '-b', str(scene), '--python-exit-code', '2',
           '-P', str(here/'master.py'), '--', str(root),
           '--frames', ','.join(map(str,needed)), '--width', str(args.width),
           '--samples', str(args.samples)]
    if args.gpu:
        cmd.extend(['--gpu',args.gpu])
    if not args.no_denoise:
        cmd.append('--denoise')
    subprocess.run(cmd,check=True)
    if not all(complete(frame_path(scene.stem,i)) for i in needed):
        sys.exit('Incomplete export for '+scene.stem)
print('Finished', root)
