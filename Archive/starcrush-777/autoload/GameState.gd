extends Node

const RELATION_LABELS := {
	-2: "Hate",
	-1: "Dislike",
	0: "Indifferent",
	1: "Like",
	2: "Love",
}

var current_contract: Dictionary = {}
var current_seed: int = 0
var run_results: Dictionary = {}
var relationships: Dictionary = {}

func _ready() -> void:
	_ensure_input_map_defaults()

func set_contract(contract: Dictionary) -> void:
	current_contract = contract.duplicate(true)

func set_seed(seed_value: int) -> void:
	current_seed = seed_value

func set_run_results(results: Dictionary) -> void:
	run_results = results.duplicate(true)

func apply_relationship_delta(character_name: String, delta: int) -> void:
	var value := int(relationships.get(character_name, 0))
	value = clamp(value + delta, -2, 2)
	relationships[character_name] = value

func get_relationship_label(character_name: String) -> String:
	var value := int(relationships.get(character_name, 0))
	return RELATION_LABELS.get(value, "Indifferent")

func _ensure_input_map_defaults() -> void:
	var lane_defaults := {
		"lane_0": [KEY_Q],
		"lane_1": [KEY_W],
		"lane_2": [KEY_A],
		"lane_3": [KEY_S],
		"lane_4": [KEY_Z],
		"lane_5": [KEY_X],
	}
	for action_name in lane_defaults.keys():
		if not InputMap.has_action(action_name):
			InputMap.add_action(action_name)
		for keycode in lane_defaults[action_name]:
			if not _action_has_key(action_name, keycode):
				var ev := InputEventKey.new()
				ev.keycode = keycode
				InputMap.action_add_event(action_name, ev)

	var misc_actions := {
		"confirm": [KEY_ENTER],
		"cancel": [KEY_ESCAPE],
		"pause": [KEY_P],
		"move_up": [KEY_UP],
		"move_down": [KEY_DOWN],
		"move_left": [KEY_LEFT],
		"move_right": [KEY_RIGHT],
	}
	for action_name in misc_actions.keys():
		if not InputMap.has_action(action_name):
			InputMap.add_action(action_name)
		for keycode in misc_actions[action_name]:
			if not _action_has_key(action_name, keycode):
				var ev := InputEventKey.new()
				ev.keycode = keycode
				InputMap.action_add_event(action_name, ev)

func _action_has_key(action_name: String, keycode: int) -> bool:
	for ev in InputMap.action_get_events(action_name):
		if ev is InputEventKey and ev.keycode == keycode:
			return true
	return false
