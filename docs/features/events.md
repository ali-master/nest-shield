# Event-driven architecture

High priority.

## Kafka Consumer Lag Protection

Use `kafkaIntake(consumer, topic, partition, end, next, freeSlots, maxBatch)` on a periodic control loop outside the paused partition. KafkaJS pause/resume applies per partition. Decimal offsets preserve integer precision. Process up to the returned batch size and commit only completed messages. Zero capacity or inconsistent offsets pause intake.
