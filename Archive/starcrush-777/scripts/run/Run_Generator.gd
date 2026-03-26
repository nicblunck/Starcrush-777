extends Node

@export var distance_step: float = 20.0
@export var spawn_start_distance: float = 40.0
@export var spawn_weights := {
	"starling": 5.0,
	"obstacle": 2.0,
	"enemy": 2.0,
	"health": 1.0,
	"repair": 1.0,
}

var rng: RandomNumberGenerator
var schedule: Array[Dictionary] = []
var lane_positions: Array[Vector3] = []
var target_distance: float = 600.0
var spawn_order: Array[String] = ["starling", "obstacle", "enemy", "health", "repair"]
var last_spawn_distance: float = 0.0

func setup(contract: Dictionary, seed_value: int, positions: Array[Vector3]) -> void:
	rng = RandomNumberGenerator.new()
	rng.seed = int(seed_value)
	lane_positions = positions
	target_distance = float(contract.get("distance", target_distance))

func generate_schedule() -> void:
	schedule.clear()
	var distance := spawn_start_distance
	while distance < target_distance:
		var lane := rng.randi_range(0, 5)
		var item_type := _pick_weighted()
		schedule.append({
			"distance": distance,
			"lane": lane,
			"type": item_type,
		})
		distance += distance_step
	last_spawn_distance = distance

func spawn_all(container: Node3D) -> void:
	for entry in schedule:
		_spawn_entry(container, entry)

func spawn_pickup_ahead(container: Node3D, item_type: String, current_distance: float, distance_ahead: float) -> void:
	var lane: int = rng.randi_range(0, 5)
	var spawn_distance: float = max(spawn_start_distance, current_distance + distance_ahead)
	_spawn_entry(container, {
		"distance": spawn_distance,
		"lane": lane,
		"type": item_type,
	})

func move_items(container: Node3D, speed: float, delta: float) -> void:
	for child in container.get_children():
		if child is SpawnItem:
			child.translate(Vector3(0, 0, speed * delta))
			if child.position.z > 2.0:
				child.queue_free()

func _spawn_entry(container: Node3D, entry: Dictionary) -> void:
	var item := SpawnItem.new()
	var lane_index: int = int(entry.get("lane", 0))
	var distance_value: float = float(entry.get("distance", 0.0))
	var lane_pos: Vector3 = lane_positions[lane_index]
	item.item_type = str(entry.get("type", "starling"))
	item.lane_index = lane_index
	item.position = lane_pos + Vector3(0, 0, -distance_value)
	container.add_child(item)

func _pick_weighted() -> String:
	var total: float = 0.0
	for key in spawn_order:
		var weight: float = float(spawn_weights.get(key, 0.0))
		total += weight
	var roll: float = rng.randf() * total
	var cumulative: float = 0.0
	for key in spawn_order:
		var weight: float = float(spawn_weights.get(key, 0.0))
		cumulative += weight
		if roll <= cumulative:
			return str(key)
	return "starling"
