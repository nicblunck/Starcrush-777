extends Node3D

@export var lane_switch_duration: float = 0.25
@export var lean_angle_degrees: float = 12.0

var lane_positions: Array[Vector3] = []
var current_lane: int = 2
var target_lane: int = 2
var switch_timer: float = 0.0
var switching: bool = false
var start_pos: Vector3 = Vector3.ZERO
var target_pos: Vector3 = Vector3.ZERO

@onready var hitbox: Area3D = $Hitbox

func _ready() -> void:
	set_process_unhandled_input(true)

func setup_lanes(positions: Array[Vector3]) -> void:
	lane_positions = positions
	if lane_positions.size() > 0:
		position = lane_positions[current_lane]

func get_hitbox() -> Area3D:
	return hitbox

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("lane_0"):
		set_lane(0)
	elif event.is_action_pressed("lane_1"):
		set_lane(1)
	elif event.is_action_pressed("lane_2"):
		set_lane(2)
	elif event.is_action_pressed("lane_3"):
		set_lane(3)
	elif event.is_action_pressed("lane_4"):
		set_lane(4)
	elif event.is_action_pressed("lane_5"):
		set_lane(5)
	elif event.is_action_pressed("move_up"):
		_move_row(-1)
	elif event.is_action_pressed("move_down"):
		_move_row(1)
	elif event.is_action_pressed("move_left"):
		_set_side(0)
	elif event.is_action_pressed("move_right"):
		_set_side(1)

func set_lane(index: int) -> void:
	if lane_positions.is_empty():
		return
	if index < 0 or index >= lane_positions.size():
		return
	target_lane = index
	start_pos = position
	target_pos = lane_positions[index]
	switch_timer = 0.0
	switching = true

func _process(delta: float) -> void:
	if not switching:
		return
	switch_timer += delta
	var t: float = min(1.0, switch_timer / lane_switch_duration)
	position = start_pos.lerp(target_pos, t)
	rotation.z = _compute_lean()
	if t >= 1.0:
		switching = false
		current_lane = target_lane
		rotation.z = 0.0

func _compute_lean() -> float:
	var dir: Vector3 = target_pos - start_pos
	var lean_sign: float = float(sign(dir.x))
	return deg_to_rad(lean_angle_degrees) * lean_sign

func _get_active_lane() -> int:
	return target_lane if switching else current_lane

func _lane_to_row_side(index: int) -> Vector2i:
	match index:
		0:
			return Vector2i(0, 0)
		1:
			return Vector2i(0, 1)
		2:
			return Vector2i(1, 0)
		3:
			return Vector2i(1, 1)
		4:
			return Vector2i(2, 0)
		5:
			return Vector2i(2, 1)
	return Vector2i(1, 0)

func _row_side_to_lane(row: int, side: int) -> int:
	row = clamp(row, 0, 2)
	side = clamp(side, 0, 1)
	if row == 0:
		return 0 if side == 0 else 1
	if row == 1:
		return 2 if side == 0 else 3
	return 4 if side == 0 else 5

func _move_row(delta_row: int) -> void:
	var rs := _lane_to_row_side(_get_active_lane())
	var next_row := rs.x + delta_row
	set_lane(_row_side_to_lane(next_row, rs.y))

func _set_side(side: int) -> void:
	var rs := _lane_to_row_side(_get_active_lane())
	set_lane(_row_side_to_lane(rs.x, side))
