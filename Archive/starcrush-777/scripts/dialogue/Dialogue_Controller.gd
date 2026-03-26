extends Control

signal dialogue_completed

@onready var speaker_label: Label = $Panel/VBox/SpeakerLabel
@onready var relationship_label: Label = $Panel/VBox/RelationshipLabel
@onready var dialogue_label: Label = $Panel/VBox/DialogueLabel
@onready var choice_a: Button = $Panel/VBox/ChoiceA
@onready var choice_b: Button = $Panel/VBox/ChoiceB
@onready var choice_c: Button = $Panel/VBox/ChoiceC

var nodes: Array[Dictionary] = []
var current_index: int = 0
var recipient_name: String = ""

func _ready() -> void:
	recipient_name = str(GameState.current_contract.get("recipient", "Recipient"))
	nodes = [
		{
			"text": "Delivery for %s. You made good time." % recipient_name,
			"choices": [
				{"text": "Kept the route tight.", "delta": 1},
				{"text": "Took the scenic way.", "delta": 0},
				{"text": "Traffic was a mess.", "delta": -1},
			],
		},
		{
			"text": "Package looks intact. Anything to report?",
			"choices": [
				{"text": "All clear.", "delta": 1},
				{"text": "Minor scratches.", "delta": 0},
				{"text": "Took a hit.", "delta": -1},
			],
		},
	]
	choice_a.pressed.connect(func(): _on_choice(0))
	choice_b.pressed.connect(func(): _on_choice(1))
	choice_c.pressed.connect(func(): _on_choice(2))
	dialogue_completed.connect(_on_dialogue_completed)
	_render_node()

func _render_node() -> void:
	var node: Dictionary = nodes[current_index]
	speaker_label.text = recipient_name
	relationship_label.text = "Relationship: %s" % GameState.get_relationship_label(recipient_name)
	dialogue_label.text = node["text"]
	choice_a.text = node["choices"][0]["text"]
	choice_b.text = node["choices"][1]["text"]
	choice_c.text = node["choices"][2]["text"]

func _on_choice(choice_index: int) -> void:
	var node: Dictionary = nodes[current_index]
	var delta: int = int(node["choices"][choice_index]["delta"])
	GameState.apply_relationship_delta(recipient_name, delta)
	current_index += 1
	if current_index >= nodes.size():
		emit_signal("dialogue_completed")
	else:
		_render_node()

func _on_dialogue_completed() -> void:
	get_tree().change_scene_to_file("res://scenes/results/Scene_RunResults.tscn")
