extends Node

@export var max_health: float = 100.0
@export var max_durability: float = 100.0
@export var base_speed: float = 10.0
@export var weight_penalty: float = 0.0
@export var durability_speed_penalty_max: float = 6.0
@export var severe_slow_multiplier: float = 0.35
@export var health_regen_rate: float = 3.0
@export var health_regen_delay: float = 2.0

var health: float = max_health
var durability: float = max_durability
var starlings: int = 0
var time_since_health_damage: float = 0.0

func configure_from_contract(contract: Dictionary) -> void:
	base_speed = float(contract.get("base_speed", base_speed))
	weight_penalty = float(contract.get("package_weight", weight_penalty))

func tick(delta: float) -> void:
	time_since_health_damage += delta
	if time_since_health_damage >= health_regen_delay and health < max_health:
		health = min(max_health, health + health_regen_rate * delta)

func apply_health_damage(amount: float) -> void:
	health = max(0.0, health - amount)
	time_since_health_damage = 0.0

func apply_durability_damage(amount: float) -> void:
	durability = max(0.0, durability - amount)

func apply_health_pickup(amount: float) -> void:
	health = min(max_health, health + amount)

func apply_repair(amount: float) -> void:
	durability = min(max_durability, durability + amount)

func add_starlings(amount: int) -> void:
	starlings += amount

func remove_starlings(amount: int) -> void:
	starlings = max(0, starlings - amount)

func get_effective_speed() -> float:
	var speed := base_speed - weight_penalty
	var durability_ratio := 0.0
	if max_durability > 0.0:
		durability_ratio = durability / max_durability
	var penalty := durability_speed_penalty_max * (1.0 - durability_ratio)
	speed -= penalty
	if durability <= 0.0:
		speed *= severe_slow_multiplier
	return max(2.0, speed)
