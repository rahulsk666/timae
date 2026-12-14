import { eventLocalRepository } from "./event.local.repository";
import type { EventRepository } from "./event.interface";

export const eventRepository: EventRepository = eventLocalRepository;
