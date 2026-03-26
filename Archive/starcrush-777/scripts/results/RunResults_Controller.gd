extends Control

@onready var time_label: Label = $Panel/VBox/TimeLabel
@onready var starlings_label: Label = $Panel/VBox/StarlingsLabel
@onready var grade_label: Label = $Panel/VBox/GradeLabel
@onready var restart_button: Button = $Panel/VBox/RestartButton
@onready var menu_button: Button = $Panel/VBox/MenuButton

func _ready() -> void:
	var results := GameState.run_results
	var time_value := float(results.get("time", 0.0))
	var starlings_value := int(results.get("starlings", 0))
	var grade_value := str(results.get("grade", "Fail"))

	time_label.text = "Time: %.1fs" % time_value
	starlings_label.text = "Starlings: %d" % starlings_value
	grade_label.text = "Grade: %s" % grade_value

	restart_button.pressed.connect(_on_restart_pressed)
	menu_button.pressed.connect(_on_menu_pressed)

func _on_restart_pressed() -> void:
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	GameState.set_seed(rng.randi())
	get_tree().change_scene_to_file("res://scenes/run/Scene_Run.tscn")

func _on_menu_pressed() -> void:
	get_tree().change_scene_to_file("res://scenes/run_select/Scene_RunSelect.tscn")
