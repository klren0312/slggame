/**
 * 资源管理器 - 简化版
 */

import { ResourceType } from '../config/GameConfig';
import { Player } from '../models/PlayerModel';
import { EventManager, GameEvent } from '../core/EventManager';

class ResourceManagerClass {
    getResource(type: ResourceType): number {
        return Player.resources[type] || 0;
    }

    getAllResources(): { [key: string]: number } {
        return { ...Player.resources };
    }

    hasEnoughResources(cost: { [key: string]: number }): boolean {
        return Player.hasResources(cost);
    }

    consumeResources(cost: { [key: string]: number }): boolean {
        const result = Player.consumeResources(cost);
        if (result) {
            EventManager.emit(GameEvent.RESOURCE_CHANGED, this.getAllResources());
        }
        return result;
    }

    addResources(gain: { [key: string]: number }): void {
        Player.addResources(gain);
        EventManager.emit(GameEvent.RESOURCE_CHANGED, this.getAllResources());
    }
}

export const ResourceManager = new ResourceManagerClass();
