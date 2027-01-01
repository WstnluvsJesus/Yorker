"""Build readable cricket figures and export OBJ meshes for YorkerUE."""

import math
import os

import bpy
from mathutils import Vector

OUT_DIR = os.environ.get("YORKER_MESH_DIR", "/home/ubuntu/YorkerUE/Content/Meshes")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in list(bpy.data.meshes):
        bpy.data.meshes.remove(block)


def add_mesh(name, primitive, location, scale, rotation=(0.0, 0.0, 0.0)):
    if primitive == "cube":
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=location, rotation=rotation)
    elif primitive == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=1.0, location=location, rotation=rotation, vertices=16)
    elif primitive == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, location=location, rotation=rotation, segments=16, ring_count=8)
    elif primitive == "cone":
        bpy.ops.mesh.primitive_cone_add(radius1=0.5, radius2=0.08, depth=1.0, location=location, rotation=rotation, vertices=12)
    else:
        raise ValueError(primitive)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj


def join_named(name, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR", center="MEDIAN")
    return joined


def export_selected(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.wm.obj_export(
        filepath=path,
        export_selected_objects=True,
        export_materials=False,
        export_triangulated_mesh=True,
        forward_axis="X",
        up_axis="Z",
    )
    print("exported", path)


def build_batter():
    clear_scene()
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)

    parts = []
    # Shirt and trousers, white kit.
    parts.append(add_mesh("torso", "cube", (0.0, 0.0, 118.0), (18.0, 28.0, 42.0)))
    parts.append(add_mesh("hips", "cube", (0.0, 0.0, 88.0), (16.0, 26.0, 16.0)))
    parts.append(add_mesh("leg_l", "cylinder", (0.0, -8.0, 48.0), (10.0, 10.0, 72.0)))
    parts.append(add_mesh("leg_r", "cylinder", (0.0, 8.0, 48.0), (10.0, 10.0, 72.0)))
    # Front of the batter is +X, toward the bowler after the actor is yawed 180.
    parts.append(add_mesh("pad_l", "cube", (8.0, -8.0, 42.0), (8.0, 12.0, 62.0)))
    parts.append(add_mesh("pad_r", "cube", (8.0, 8.0, 42.0), (8.0, 12.0, 62.0)))
    parts.append(add_mesh("shoe_l", "cube", (2.0, -8.0, 6.0), (22.0, 12.0, 8.0)))
    parts.append(add_mesh("shoe_r", "cube", (2.0, 8.0, 6.0), (22.0, 12.0, 8.0)))
    parts.append(add_mesh("helmet", "sphere", (0.0, 0.0, 158.0), (24.0, 22.0, 22.0)))
    parts.append(add_mesh("peak", "cube", (14.0, 0.0, 154.0), (10.0, 18.0, 3.0)))
    parts.append(add_mesh("grille", "cube", (12.0, 0.0, 146.0), (3.0, 16.0, 10.0)))
    parts.append(add_mesh("arm_l", "cylinder", (4.0, -18.0, 112.0), (7.0, 7.0, 36.0), (0.0, math.radians(18), math.radians(12))))
    parts.append(add_mesh("arm_r", "cylinder", (8.0, 16.0, 108.0), (7.0, 7.0, 34.0), (0.0, math.radians(28), math.radians(-18))))
    parts.append(add_mesh("glove_l", "sphere", (10.0, -20.0, 92.0), (8.0, 8.0, 8.0)))
    parts.append(add_mesh("glove_r", "sphere", (16.0, 18.0, 88.0), (8.0, 8.0, 8.0)))

    body = join_named("BatterBody", parts)
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    export_selected("batter_body.obj")

    clear_scene()
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    bat_parts = [
        add_mesh("blade", "cube", (0.0, 0.0, 28.0), (4.2, 10.0, 56.0)),
        add_mesh("shoulder", "cube", (0.0, 0.0, 58.0), (3.6, 8.0, 8.0)),
        add_mesh("handle", "cylinder", (0.0, 0.0, 74.0), (3.2, 3.2, 28.0)),
        add_mesh("grip", "cylinder", (0.0, 0.0, 82.0), (3.6, 3.6, 14.0)),
    ]
    bat = join_named("CricketBat", bat_parts)
    bpy.ops.object.select_all(action="DESELECT")
    bat.select_set(True)
    export_selected("cricket_bat.obj")


def build_bowler():
    clear_scene()
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    parts = [
        add_mesh("torso", "cube", (0.0, 0.0, 118.0), (18.0, 28.0, 42.0)),
        add_mesh("hips", "cube", (0.0, 0.0, 88.0), (16.0, 26.0, 16.0)),
        add_mesh("leg_l", "cylinder", (0.0, -8.0, 48.0), (10.0, 10.0, 72.0)),
        add_mesh("leg_r", "cylinder", (0.0, 8.0, 48.0), (10.0, 10.0, 72.0)),
        add_mesh("shoe_l", "cube", (2.0, -8.0, 6.0), (22.0, 12.0, 8.0)),
        add_mesh("shoe_r", "cube", (2.0, 8.0, 6.0), (22.0, 12.0, 8.0)),
        add_mesh("head", "sphere", (0.0, 0.0, 156.0), (20.0, 20.0, 22.0)),
        add_mesh("cap", "cylinder", (0.0, 0.0, 166.0), (22.0, 22.0, 6.0)),
        add_mesh("brim", "cube", (12.0, 0.0, 164.0), (12.0, 16.0, 2.0)),
        add_mesh("arm_l", "cylinder", (-2.0, -18.0, 112.0), (7.0, 7.0, 36.0), (0.0, math.radians(-10), math.radians(8))),
    ]
    body = join_named("BowlerBody", parts)
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    export_selected("bowler_body.obj")

    clear_scene()
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    arm_parts = [
        add_mesh("upper", "cylinder", (0.0, 0.0, -16.0), (7.0, 7.0, 32.0)),
        add_mesh("fore", "cylinder", (0.0, 0.0, -42.0), (6.0, 6.0, 28.0)),
        add_mesh("hand", "sphere", (0.0, 0.0, -60.0), (8.0, 8.0, 8.0)),
    ]
    arm = join_named("BowlingArm", arm_parts)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    export_selected("bowling_arm.obj")


def build_fielder():
    clear_scene()
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    parts = [
        add_mesh("torso", "cube", (0.0, 0.0, 112.0), (16.0, 26.0, 40.0)),
        add_mesh("hips", "cube", (0.0, 0.0, 84.0), (15.0, 24.0, 14.0)),
        add_mesh("leg_l", "cylinder", (0.0, -7.0, 46.0), (9.0, 9.0, 68.0)),
        add_mesh("leg_r", "cylinder", (0.0, 7.0, 46.0), (9.0, 9.0, 68.0)),
        add_mesh("head", "sphere", (0.0, 0.0, 148.0), (18.0, 18.0, 20.0)),
        add_mesh("cap", "cylinder", (0.0, 0.0, 158.0), (20.0, 20.0, 5.0)),
        add_mesh("arm_l", "cylinder", (0.0, -16.0, 108.0), (6.0, 6.0, 34.0)),
        add_mesh("arm_r", "cylinder", (0.0, 16.0, 108.0), (6.0, 6.0, 34.0)),
    ]
    body = join_named("FielderBody", parts)
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    export_selected("fielder_body.obj")


def build_ball_and_stumps():
    clear_scene()
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    ball = add_mesh("ball", "sphere", (0.0, 0.0, 0.0), (14.0, 14.0, 14.0))
    seam = add_mesh("seam", "cylinder", (0.0, 0.0, 0.0), (14.6, 14.6, 1.4), (math.radians(90), 0.0, 0.0))
    joined = join_named("CricketBall", [ball, seam])
    bpy.ops.object.select_all(action="DESELECT")
    joined.select_set(True)
    export_selected("cricket_ball.obj")

    clear_scene()
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    stumps = [
        add_mesh("s1", "cylinder", (0.0, -11.0, 36.0), (4.0, 4.0, 72.0)),
        add_mesh("s2", "cylinder", (0.0, 0.0, 36.0), (4.0, 4.0, 72.0)),
        add_mesh("s3", "cylinder", (0.0, 11.0, 36.0), (4.0, 4.0, 72.0)),
        add_mesh("bail", "cube", (0.0, 0.0, 74.0), (3.0, 28.0, 3.0)),
    ]
    wicket = join_named("Wicket", stumps)
    bpy.ops.object.select_all(action="DESELECT")
    wicket.select_set(True)
    export_selected("wicket.obj")


def main():
    build_batter()
    build_bowler()
    build_fielder()
    build_ball_and_stumps()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT_DIR, "cricket_models.blend"))
    print("done")


if __name__ == "__main__":
    main()
