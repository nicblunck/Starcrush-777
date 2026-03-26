extends Node3D

signal run_completed
signal run_failed

@export var lane_top_x: float = 1.2
@export var lane_top_y: float = 2.2
@export var lane_mid_x: float = 2.4
@export var lane_bottom_x: float = 1.2
@export var lane_bottom_y: float = 2.2
@export var lane_center_offset: Vector3 = Vector3.ZERO
@export var repair_spawn_interval_high: float = 6.0
@export var repair_spawn_interval_low: float = 2.0
@export var repair_spawn_distance_ahead: float = 25.0
@export var repair_spawn_threshold: float = 0.8

@onready var player_mover: Node = $Player
@onready var spawn_container: Node3D = $SpawnContainer
@onready var player_stats: Node = $PlayerStats
@onready var damage_resolver: Node = $DamageResolver
@onready var run_generator: Node = $RunGenerator
@onready var run_grader: Node = $RunGrader
@onready var lane_markers: Node3D = $LaneMarkers
@onready var health_label: Label = $HUD/Panel/VBox/HealthLabel
@onready var durability_label: Label = $HUD/Panel/VBox/DurabilityLabel
@onready var starlings_label: Label = $HUD/Panel/VBox/StarlingsLabel
@onready var time_label: Label = $HUD/Panel/VBox/TimeLabel
@onready var distance_label: Label = $HUD/Panel/VBox/DistanceLabel

var distance_traveled: float = 0.0
var time_elapsed: float = 0.0
var run_active: bool = true
var target_distance: float = 600.0
var repair_spawn_timer: float = 0.0

func _ready() -> void:
	var contract := GameState.current_contract
	if contract.is_empty():
		contract = {
			"recipient": "Nova Reyes",
			"package_size": "Medium",
			"package_weight": 2.0,
			"value": 1200,
			"distance": 600.0,
			"difficulty_label": "Normal",
			"base_speed": 10.0,
		}
		GameState.set_contract(contract)
	target_distance = float(contract.get("distance", target_distance))
	player_stats.configure_from_contract(contract)

	var lanes := _build_lane_positions()
	player_mover.setup_lanes(lanes)
	_build_lane_markers(lanes)

	run_generator.setup(contract, GameState.current_seed, lanes)
	run_generator.generate_schedule()
	run_generator.spawn_all(spawn_container)

	damage_resolver.setup(player_stats)
	player_mover.get_hitbox().area_entered.connect(damage_resolver.handle_area)
	damage_resolver.player_died.connect(_on_player_died)

	run_completed.connect(_on_run_completed)
	run_failed.connect(_on_run_failed)

func _physics_process(delta: float) -> void:
	if not run_active:
		return
	time_elapsed += delta
	player_stats.tick(delta)
	damage_resolver.tick(delta)

	var speed: float = player_stats.get_effective_speed()
	distance_traveled += speed * delta
	run_generator.move_items(spawn_container, speed, delta)

	if distance_traveled >= target_distance:
		_end_run(true)

	_update_hud()
	_update_repair_spawns(delta)

func _update_hud() -> void:
	if health_label == null:
		return
	health_label.text = "Health: %.0f / %.0f" % [player_stats.health, player_stats.max_health]
	durability_label.text = "Bike: %.0f / %.0f" % [player_stats.durability, player_stats.max_durability]
	starlings_label.text = "Starlings: %d" % player_stats.starlings
	time_label.text = "Time: %.1fs" % time_elapsed
	var remaining: float = max(0.0, target_distance - distance_traveled)
	distance_label.text = "Distance Left: %.0fm" % remaining

func _update_repair_spawns(delta: float) -> void:
	var durability_ratio: float = 1.0
	if player_stats.max_durability > 0.0:
		durability_ratio = player_stats.durability / player_stats.max_durability
	if durability_ratio >= repair_spawn_threshold:
		repair_spawn_timer = 0.0
		return
	repair_spawn_timer += delta
	var t: float = clamp((repair_spawn_threshold - durability_ratio) / repair_spawn_threshold, 0.0, 1.0)
	var interval: float = lerp(repair_spawn_interval_high, repair_spawn_interval_low, t)
	if repair_spawn_timer >= interval:
		repair_spawn_timer = 0.0
		run_generator.spawn_pickup_ahead(
			spawn_container,
			"repair",
			distance_traveled,
			repair_spawn_distance_ahead
		)

func _on_player_died() -> void:
	if run_active:
		_end_run(false)

func _end_run(success: bool) -> void:
	run_active = false
	var grade: String = run_grader.compute_grade(time_elapsed, player_stats.starlings, success)
	GameState.set_run_results({
		"time": time_elapsed,
		"starlings": player_stats.starlings,
		"grade": grade,
		"success": success,
	})
	if success:
		emit_signal("run_completed")
	else:
		emit_signal("run_failed")

func _on_run_completed() -> void:
	get_tree().change_scene_to_file("res://scenes/dialogue/Scene_DeliveryDialogue.tscn")

func _on_run_failed() -> void:
	get_tree().change_scene_to_file("res://scenes/results/Scene_RunResults.tscn")

func _build_lane_positions() -> Array[Vector3]:
	# Locked lane indices with screen-extremes:
	# 0=Top-Left, 1=Top-Right, 2=Mid-Left, 3=Mid-Right, 4=Bottom-Left, 5=Bottom-Right
	return [
		Vector3(-lane_top_x, lane_top_y, 0) + lane_center_offset,
		Vector3(lane_top_x, lane_top_y, 0) + lane_center_offset,
		Vector3(-lane_mid_x, 0, 0) + lane_center_offset,
		Vector3(lane_mid_x, 0, 0) + lane_center_offset,
		Vector3(-lane_bottom_x, -lane_bottom_y, 0) + lane_center_offset,
		Vector3(lane_bottom_x, -lane_bottom_y, 0) + lane_center_offset,
	]

func _build_lane_markers(lanes: Array[Vector3]) -> void:
	if lane_markers == null:
		return
	for child in lane_markers.get_children():
		child.queue_free()
	for i in lanes.size():
		var marker := MeshInstance3D.new()
		var mesh := SphereMesh.new()
		mesh.radius = 0.22
		mesh.height = 0.44
		marker.mesh = mesh
		var mat := StandardMaterial3D.new()
		match i:
			0:
				mat.albedo_color = Color(0.9, 0.6, 0.2)
			1:
				mat.albedo_color = Color(0.9, 0.2, 0.6)
			2:
				mat.albedo_color = Color(0.2, 0.8, 0.9)
			3:
				mat.albedo_color = Color(0.6, 0.9, 0.2)
			4:
				mat.albedo_color = Color(0.8, 0.8, 0.8)
			5:
				mat.albedo_color = Color(0.2, 0.4, 0.9)
		marker.material_override = mat
		marker.position = lanes[i]
		lane_markers.add_child(marker)
