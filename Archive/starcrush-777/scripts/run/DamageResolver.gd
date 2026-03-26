extends Node

signal player_died

@export var enemy_damage: float = 25.0
@export var obstacle_durability_damage: float = 25.0
@export var obstacle_starling_loss: int = 10
@export var invuln_duration: float = 1.0
@export var health_pickup_amount: float = 30.0
@export var repair_pickup_amount: float = 30.0
@export var starling_pickup_amount: int = 5

var invuln_timer: float = 0.0
var player_stats: Node = null

func setup(stats: Node) -> void:
	player_stats = stats

func tick(delta: float) -> void:
	if invuln_timer > 0.0:
		invuln_timer = max(0.0, invuln_timer - delta)

func handle_area(area: Area3D) -> void:
	if area == null or not (area is SpawnItem):
		return
	var item := area as SpawnItem
	if item.is_pickup():
		_apply_pickup(item)
		item.queue_free()
		return
	if invuln_timer > 0.0:
		return
	_apply_hazard(item)
	invuln_timer = invuln_duration
	item.queue_free()
	if player_stats.health <= 0.0:
		emit_signal("player_died")

func _apply_pickup(item: SpawnItem) -> void:
	match item.item_type:
		"starling":
			player_stats.add_starlings(starling_pickup_amount)
		"health":
			player_stats.apply_health_pickup(health_pickup_amount)
		"repair":
			player_stats.apply_repair(repair_pickup_amount)

func _apply_hazard(item: SpawnItem) -> void:
	match item.item_type:
		"enemy":
			player_stats.apply_health_damage(enemy_damage)
		"obstacle":
			player_stats.apply_durability_damage(obstacle_durability_damage)
			player_stats.remove_starlings(obstacle_starling_loss)
