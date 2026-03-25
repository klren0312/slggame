/**
 * 玩家数据 - 简化版
 */

import { ResourceType } from '../config/GameConfig';

export class PlayerModel {
    resources: { [key: string]: number } = {
        [ResourceType.GOLD]: 1000,
        [ResourceType.WOOD]: 500,
        [ResourceType.STONE]: 300,
        [ResourceType.FOOD]: 200,
    };

    population: number = 0;
    populationLimit: number = 10;

    hasResources(cost: { [key: string]: number }): boolean {
        for (const key in cost) {
            if ((this.resources[key] || 0) < (cost[key] || 0)) {
                return false;
            }
        }
        return true;
    }

    consumeResources(cost: { [key: string]: number }): boolean {
        if (!this.hasResources(cost)) return false;
        for (const key in cost) {
            this.resources[key] -= cost[key] || 0;
        }
        return true;
    }

    addResources(gain: { [key: string]: number }): void {
        for (const key in gain) {
            this.resources[key] = (this.resources[key] || 0) + (gain[key] || 0);
        }
    }
}

export const Player = new PlayerModel();
