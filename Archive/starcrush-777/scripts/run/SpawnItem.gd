extends Area3D
class_name SpawnItem

@export var item_type: String = "starling"
@export var lane_index: int = 0

func _ready() -> void:
	monitoring = true
	monitorable = true
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(0.7, 0.7, 0.7)
	shape.shape = box
	add_child(shape)

	var mesh := MeshInstance3D.new()
	var box_mesh := BoxMesh.new()
	box_mesh.size = Vector3(0.5, 0.5, 0.5)
	mesh.mesh = box_mesh
	mesh.material_override = _make_material()
	add_child(mesh)

func is_pickup() -> bool:
	return item_type in ["starling", "health", "repair"]

func _make_material() -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	match item_type:
		"starling":
			mat.albedo_color = Color(1.0, 0.8, 0.2)
		"health":
			mat.albedo_color = Color(0.2, 0.9, 0.3)
		"repair":
			mat.albedo_color = Color(0.2, 0.7, 1.0)
		"enemy":
			mat.albedo_color = Color(1.0, 0.2, 0.2)
		"obstacle":
			mat.albedo_color = Color(0.5, 0.5, 0.5)
		_:
			mat.albedo_color = Color(1, 1, 1)
	return mat
