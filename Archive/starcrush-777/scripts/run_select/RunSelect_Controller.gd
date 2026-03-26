extends Control

@onready var recipient_label: Label = $Panel/VBox/RecipientLabel
@onready var package_label: Label = $Panel/VBox/PackageLabel
@onready var value_label: Label = $Panel/VBox/ValueLabel
@onready var distance_label: Label = $Panel/VBox/DistanceLabel
@onready var difficulty_label: Label = $Panel/VBox/DifficultyLabel
@onready var start_button: Button = $Panel/VBox/StartButton

const DEFAULT_CONTRACT := {
	"recipient": "Nova Reyes",
	"package_size": "Medium",
	"package_weight": 2.0,
	"value": 1200,
	"distance": 600.0,
	"difficulty_label": "Normal",
	"base_speed": 10.0,
}

func _ready() -> void:
	_render_contract(DEFAULT_CONTRACT)
	start_button.pressed.connect(_on_start_pressed)

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("confirm"):
		_on_start_pressed()

func _render_contract(contract: Dictionary) -> void:
	recipient_label.text = "Recipient: %s" % contract["recipient"]
	package_label.text = "Package: %s (Weight %.1f)" % [contract["package_size"], contract["package_weight"]]
	value_label.text = "Value: %d starlings" % int(contract["value"])
	distance_label.text = "Distance: %dm" % int(contract["distance"])
	difficulty_label.text = "Difficulty: %s" % contract["difficulty_label"]

func _on_start_pressed() -> void:
	var gs: Node = get_node_or_null("/root/GameState")
	if gs != null:
		gs.call("set_contract", DEFAULT_CONTRACT)
		var rng: RandomNumberGenerator = RandomNumberGenerator.new()
		rng.randomize()
		gs.call("set_seed", rng.randi())
	else:
		push_warning("GameState autoload not found, continuing without state.")
	var err: int = get_tree().change_scene_to_file("res://scenes/run/Scene_Run.tscn")
	if err != OK:
		push_error("Failed to change scene: %s" % err)
