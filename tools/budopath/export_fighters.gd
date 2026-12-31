extends SceneTree
## Takes Kenji and Ren out of Budopath as they stand in guard: a GLB of each one, dressed and at rest, and `guard.json`
## with the pose and what Godot makes of it, which the native app is compared with.
##   godot --headless --path COPY_OF/game/godot --script /absolute/path/to/export_fighters.gd -- OUTPUT_DIR
## Use a copy of the game: Godot writes in the project it opens.

const TICKS := 90
const TEXTURE_SIZE := 256
## One vertex of so many is kept to compare the skin.
const SAMPLE := 97

var _bytes := PackedByteArray()
var _views := []
var _accessors := []
var _images := []
var _materials := []


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var out: String = OS.get_cmdline_user_args()[0]
	var game = load("res://app/arena_round.tscn").instantiate()
	root.add_child(game)
	game.set_physics_process(false)
	var arena = game.arena
	arena.set_process(false)
	arena.ai_enabled = false
	arena.rng.seed = 7
	for i in TICKS:
		game._physics_process(1.0 / 60.0)
		arena._process(0.0)
	# The skeleton as it is drawn, with all that modifies it.
	var drawn := {}
	for f in arena.fighters:
		f.skel.skeleton_updated.connect(func():
			var globals := []
			for b in f.skel.get_bone_count():
				globals.append(f.skel.get_bone_global_pose(b))
			drawn[f] = globals)
	for i in 3:
		await process_frame
	var guard := {"fighters": []}
	for f in arena.fighters:
		var who := String(f.root.name).trim_prefix("Fighter_").to_lower()
		if not drawn.has(f):
			printerr("The skeleton of %s was never drawn" % who)
			quit(1)
			return
		var worst := 0.0
		for b in f.skel.get_bone_count():
			if f.pose._mod_global.has(b):
				worst = maxf(worst, drawn[f][b].origin.distance_to(f.pose._mod_global[b].origin))
		print("%s: %s, the drawn bones are within %.5f m of the solved ones" % [who, f.kamae, worst])
		guard.fighters.append(_pose(who, f, drawn[f]))
		_save_glb(out.path_join(who + ".glb"), f.skel)
	var file := FileAccess.open(out.path_join("guard.json"), FileAccess.WRITE)
	file.store_string(JSON.stringify(guard, "", false, true))
	file.close()
	quit(0)


func _numbers(t: Transform3D) -> Array:
	var q := t.basis.get_rotation_quaternion()
	return [t.origin.x, t.origin.y, t.origin.z, q.x, q.y, q.z, q.w]


func _meshes(skel: Skeleton3D) -> Array:
	return skel.find_children("*", "MeshInstance3D", true, false).filter(func(m): return m.is_visible_in_tree() and m.skin != null)


func _pose(who: String, f, globals: Array) -> Dictionary:
	var skel: Skeleton3D = f.skel
	var names := []
	var local := []
	var world := []
	for b in skel.get_bone_count():
		var parent := skel.get_bone_parent(b)
		names.append(skel.get_bone_name(b))
		local.append(_numbers(globals[b] if parent < 0 else globals[parent].affine_inverse() * globals[b]))
		var at: Vector3 = skel.global_transform * globals[b].origin
		world.append([at.x, at.y, at.z])
	var skin := []
	for mi in _meshes(skel):
		var a: Array = mi.mesh.surface_get_arrays(0)
		var per: int = a[Mesh.ARRAY_BONES].size() / a[Mesh.ARRAY_VERTEX].size()
		for v in range(0, a[Mesh.ARRAY_VERTEX].size(), SAMPLE):
			var at := Vector3.ZERO
			var sum := 0.0
			for k in per:
				var w: float = a[Mesh.ARRAY_WEIGHTS][v * per + k]
				var i: int = a[Mesh.ARRAY_BONES][v * per + k]
				at += w * (globals[_bone(skel, mi.skin, i)] * mi.skin.get_bind_pose(i) * a[Mesh.ARRAY_VERTEX][v])
				sum += w
			at = skel.global_transform * (at / sum)
			skin.append({"mesh": String(mi.name), "vertex": v, "at": [at.x, at.y, at.z]})
	return {"name": who, "stance": f.kamae, "place": _numbers(skel.global_transform), "bones": names, "local": local, "world": world, "skin": skin}


func _bone(skel: Skeleton3D, skin: Skin, i: int) -> int:
	return skel.find_bone(skin.get_bind_name(i)) if skin.get_bind_name(i) != &"" else skin.get_bind_bone(i)


# --- glTF ---

func _view(data: PackedByteArray, target := 0) -> int:
	while _bytes.size() % 4 != 0:
		_bytes.append(0)
	var view := {"buffer": 0, "byteOffset": _bytes.size(), "byteLength": data.size()}
	if target != 0:
		view.target = target
	_views.append(view)
	_bytes.append_array(data)
	return _views.size() - 1


func _accessor(data: PackedByteArray, component: int, type: String, count: int, more := {}) -> int:
	var a := {"bufferView": _view(data, more.get("target", 0)), "componentType": component, "type": type, "count": count}
	for key in more:
		if key != "target":
			a[key] = more[key]
	_accessors.append(a)
	return _accessors.size() - 1


func _hair_color(skel: Skeleton3D) -> Array:
	for mi in _meshes(skel):
		if String(mi.name).begins_with("Hair"):
			var c: Color = mi.get_active_material(0).albedo_color.srgb_to_linear()
			# The gray of the picture takes away more than half.
			return [c.r * 2.5, c.g * 2.5, c.b * 2.5, 1.0]
	return [1.0, 1.0, 1.0, 1.0]


func _texture(texture: Texture2D) -> int:
	var image := texture.get_image()
	if image.is_compressed():
		image.decompress()
	image.clear_mipmaps()
	image.convert(Image.FORMAT_RGB8)
	if image.get_width() > TEXTURE_SIZE:
		image.resize(TEXTURE_SIZE, TEXTURE_SIZE, Image.INTERPOLATE_LANCZOS)
	_images.append({"mimeType": "image/png", "bufferView": _view(image.save_png_to_buffer())})
	return _images.size() - 1


func _material(mat: Material) -> int:
	var color := Color.WHITE
	var pbr := {"metallicFactor": 0.0, "roughnessFactor": 0.9}
	var out := {"pbrMetallicRoughness": pbr}
	if mat is BaseMaterial3D:
		color = mat.albedo_color
		pbr.roughnessFactor = mat.roughness
		if mat.albedo_texture != null:
			pbr.baseColorTexture = {"index": _texture(mat.albedo_texture)}
		if mat.cull_mode == BaseMaterial3D.CULL_DISABLED:
			out.doubleSided = true
	elif mat is ShaderMaterial:      # the cloth of the judogi
		var tint = mat.get_shader_parameter("tint")
		color = tint if tint is Color else Color(tint.x, tint.y, tint.z)
		out.doubleSided = true
	color = color.srgb_to_linear()
	pbr.baseColorFactor = [color.r, color.g, color.b, 1.0]
	_materials.append(out)
	return _materials.size() - 1


## glTF winds its triangles the other way.
func _flipped(indices: PackedInt32Array) -> PackedInt32Array:
	var out := indices.duplicate()
	for i in range(0, out.size(), 3):
		out[i + 1] = indices[i + 2]
		out[i + 2] = indices[i + 1]
	return out


## The shirt of Ren reaches the ears in the game, where nobody should see it: what follows the head is left out.
func _below_head(indices: PackedInt32Array, a: Array, head: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	for i in range(0, indices.size(), 3):
		var is_head := false
		for v in indices.slice(i, i + 3):
			for k in 4:
				is_head = is_head or (a[Mesh.ARRAY_BONES][v * 4 + k] == head and a[Mesh.ARRAY_WEIGHTS][v * 4 + k] > 0.5)
		if not is_head:
			out.append_array(indices.slice(i, i + 3))
	return out


func _save_glb(path: String, skel: Skeleton3D) -> void:
	_bytes = PackedByteArray()
	_views = []
	_accessors = []
	_images = []
	_materials = []
	var nodes := []
	var roots := []
	for b in skel.get_bone_count():
		var rest := _numbers(skel.get_bone_rest(b))
		var node := {"name": skel.get_bone_name(b), "translation": rest.slice(0, 3), "rotation": rest.slice(3)}
		if skel.get_bone_children(b).size() > 0:
			node.children = Array(skel.get_bone_children(b))
		if skel.get_bone_parent(b) < 0:
			roots.append(b)
		nodes.append(node)
	var meshes := []
	var skins := []
	for mi in _meshes(skel):
		var joints := []
		var binds := PackedFloat32Array()
		for i in mi.skin.get_bind_count():
			joints.append(_bone(skel, mi.skin, i))
			var t: Transform3D = mi.skin.get_bind_pose(i)
			for c in [t.basis.x, t.basis.y, t.basis.z, t.origin]:
				binds.append_array([c.x, c.y, c.z, 1.0 if c == t.origin and binds.size() % 16 == 12 else 0.0])
		skins.append({"joints": joints, "inverseBindMatrices": _accessor(binds.to_byte_array(), 5126, "MAT4", joints.size())})
		var a: Array = mi.mesh.surface_get_arrays(0)
		var count: int = a[Mesh.ARRAY_VERTEX].size()
		var per: int = a[Mesh.ARRAY_BONES].size() / count
		var box: AABB = AABB(a[Mesh.ARRAY_VERTEX][0], Vector3.ZERO)
		var bones := PackedByteArray()
		var weights := PackedFloat32Array()
		var colors := PackedFloat32Array()
		for v in count:
			box = box.expand(a[Mesh.ARRAY_VERTEX][v])
			var sum := 0.0
			for k in 4:
				sum += a[Mesh.ARRAY_WEIGHTS][v * per + k]
			for k in 4:
				bones.append(a[Mesh.ARRAY_BONES][v * per + k])
				weights.append(a[Mesh.ARRAY_WEIGHTS][v * per + k] / sum)
			if a[Mesh.ARRAY_COLOR] != null:
				var c: Color = a[Mesh.ARRAY_COLOR][v]
				colors.append_array([c.r, c.g, c.b, 1.0])
		if per != 4:
			push_error("%s has %d bones for each vertex" % [mi.name, per])
		var end := box.position + box.size
		var attributes := {
			"POSITION": _accessor(a[Mesh.ARRAY_VERTEX].to_byte_array(), 5126, "VEC3", count,
				{"target": 34962, "min": [box.position.x, box.position.y, box.position.z], "max": [end.x, end.y, end.z]}),
			"NORMAL": _accessor(a[Mesh.ARRAY_NORMAL].to_byte_array(), 5126, "VEC3", count, {"target": 34962}),
			"JOINTS_0": _accessor(bones, 5121, "VEC4", count, {"target": 34962}),
			"WEIGHTS_0": _accessor(weights.to_byte_array(), 5126, "VEC4", count, {"target": 34962}),
		}
		if a[Mesh.ARRAY_TEX_UV] != null:
			attributes.TEXCOORD_0 = _accessor(a[Mesh.ARRAY_TEX_UV].to_byte_array(), 5126, "VEC2", count, {"target": 34962})
		var mat: Material = mi.get_active_material(0)
		if not colors.is_empty() and (mat is ShaderMaterial or mat.vertex_color_use_as_albedo):
			attributes.COLOR_0 = _accessor(colors.to_byte_array(), 5126, "VEC4", count, {"target": 34962})
		var indices := _flipped(a[Mesh.ARRAY_INDEX])
		if mi.name == "JudogiShirt":
			indices = _below_head(indices, a, joints.find(skel.find_bone("Head")))
		var material := _material(mat)
		if mi.name == "Eyebrows":      # their picture is gray, to be dyed as the hair is
			_materials[material].pbrMetallicRoughness.baseColorFactor = _hair_color(skel)
		meshes.append({"name": String(mi.name), "primitives": [{
			"attributes": attributes, "indices": _accessor(indices.to_byte_array(), 5125, "SCALAR", indices.size(), {"target": 34963}), "material": material,
		}]})
		roots.append(nodes.size())
		nodes.append({"name": String(mi.name), "mesh": meshes.size() - 1, "skin": skins.size() - 1})
	var doc := {
		"asset": {"version": "2.0", "generator": "Tranfusion export_fighters.gd"}, "scene": 0, "scenes": [{"nodes": roots}],
		"nodes": nodes, "meshes": meshes, "skins": skins, "materials": _materials, "accessors": _accessors, "bufferViews": _views,
		"buffers": [{"byteLength": _bytes.size()}],
	}
	if not _images.is_empty():
		doc.images = _images
		doc.textures = range(_images.size()).map(func(i): return {"source": i})
	var text := JSON.stringify(doc, "", false, true).to_utf8_buffer()
	while text.size() % 4 != 0:
		text.append(32)
	while _bytes.size() % 4 != 0:
		_bytes.append(0)
	var file := FileAccess.open(path, FileAccess.WRITE)
	for n in [0x46546C67, 2, 28 + text.size() + _bytes.size(), text.size(), 0x4E4F534A]:
		file.store_32(n)
	file.store_buffer(text)
	file.store_32(_bytes.size())
	file.store_32(0x004E4942)
	file.store_buffer(_bytes)
	file.close()
	print("  %s: %d meshes, %d KB" % [path.get_file(), meshes.size(), (28 + text.size() + _bytes.size()) / 1024])
