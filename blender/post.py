"""Turn the Blender renders into web assets and the CAMPUS constant for the dashboard.
usage: python post.py <final_dir> <points.json> <project_dir>"""
import sys, json, os
from PIL import Image

final, ptsf, proj_dir = sys.argv[1:4]
pts = json.load(open(ptsf))
W_OUT = 1100
os.makedirs(os.path.join(proj_dir, 'img'), exist_ok=True)

campus = Image.open(os.path.join(final, 'campus.png')).convert('RGBA')
W, H = campus.size
k = W_OUT / W
campus_s = campus.resize((W_OUT, round(H * k)), Image.LANCZOS)
campus_s.save(os.path.join(proj_dir, 'img', 'campus.webp'), 'WEBP', quality=86, method=6)

amb = Image.open(os.path.join(final, 'ambulance.png')).convert('RGBA')
bbox = amb.getchannel('A').point(lambda a: 255 if a > 120 else 0).getbbox()
pad = 44
l, t, r, b = max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(W, bbox[2] + pad), min(H, bbox[3] + pad)
crop = amb.crop((l, t, r, b))
crop = crop.resize((max(1, round(crop.width * k)), max(1, round(crop.height * k))), Image.LANCZOS)
crop.save(os.path.join(proj_dir, 'img', 'ambulance.webp'), 'WEBP', quality=88, method=6)

r3 = lambda v: round(v, 3)
CAMPUS = {
    'w': W_OUT, 'h': campus_s.height,
    'tower': pts['tower'], 'entrance': pts['entrance'],
    'amb': {'l': r3(l / W * 100), 't': r3(t / H * 100), 'w': r3((r - l) / W * 100),
            'dx': r3(pts['start'][0] - pts['end'][0]), 'dy': r3(pts['start'][1] - pts['end'][1]),
            'lr': pts['lr'], 'lb': pts['lb']},
}
print(json.dumps(CAMPUS))
for f in ('campus.webp', 'ambulance.webp'):
    print(f, os.path.getsize(os.path.join(proj_dir, 'img', f)) // 1024, 'KB')
