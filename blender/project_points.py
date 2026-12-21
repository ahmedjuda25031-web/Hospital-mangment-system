"""Open the saved hospital scene and project the points the web page needs (percent of the image)."""
import bpy, sys, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
out = sys.argv[sys.argv.index('--') + 1]
sc = bpy.context.scene; cam = sc.camera
sc.render.resolution_x, sc.render.resolution_y = 1600, 1244
def proj(p):
    v = world_to_camera_view(sc, cam, Vector(p)); return [round(v.x * 100, 3), round((1 - v.y) * 100, 3)]
ROAD_Y = -4.6; ax, ay = -1.6, ROAD_Y - 0.35
TX, TY, TD = 1.4, 0.9, 3.2; WX, WY, WD, FH = -2.25, 0.2, 3.0, 0.78
pts = {
    'start': proj((-7.4, ay, 0.4)), 'end': proj((ax, ay, 0.4)),
    'lr': proj((ax + 0.3, ay - 0.13, 0.8)), 'lb': proj((ax + 0.3, ay + 0.13, 0.8)),
    'tower': proj((TX - 0.6, TY - TD / 2, 3.4)), 'entrance': proj((WX + 0.2, WY - WD / 2 - 0.5, FH + 0.12)),
}
json.dump(pts, open(out, 'w')); print('PTS', json.dumps(pts))
