extends Node

@export var s_time_threshold: float = 65.0
@export var a_time_threshold: float = 80.0
@export var b_time_threshold: float = 95.0
@export var c_time_threshold: float = 115.0
@export var d_time_threshold: float = 135.0
@export var time_bonus_per_starling: float = 0.05

func compute_grade(time_sec: float, starlings: int, success: bool) -> String:
	if not success:
		return "Fail"
	var adjusted_time := time_sec - (float(starlings) * time_bonus_per_starling)
	if adjusted_time <= s_time_threshold:
		return "S"
	if adjusted_time <= a_time_threshold:
		return "A"
	if adjusted_time <= b_time_threshold:
		return "B"
	if adjusted_time <= c_time_threshold:
		return "C"
	if adjusted_time <= d_time_threshold:
		return "D"
	return "Fail"
