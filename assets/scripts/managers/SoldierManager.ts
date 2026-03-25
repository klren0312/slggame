/**
 * 士兵管理器 - 简化版
 */

import { SoldierType, SOLDIER_DATA, ResourceType } from '../config/GameConfig';
import { SoldierModel, SoldierStatus } from '../models/SoldierModel';
import { Player } from '../models/PlayerModel';
import { ResourceManager } from './ResourceManager';
import { BuildingManager } from './BuildingManager';
import { TimerManager } from '../core/TimerManager';
import { EventManager, GameEvent } from '../core/EventManager';

class SoldierManagerClass {
    private soldiers: SoldierModel[] = [];
    private trainingQueue: SoldierModel[] = [];

    getAllSoldiers(): SoldierModel[] {
        return this.soldiers;
    }

    getTotalSoldierCount(): number {
        return this.soldiers.filter(s => s.status === SoldierStatus.IDLE).length;
    }

    startTraining(type: SoldierType, count: number): { success: boolean; message: string } {
        const data = SOLDIER_DATA[type];

        if (!BuildingManager.hasAvailableBarracks()) {
            return { success: false, message: '请先建造兵营' };
        }

        if (this.getTotalSoldierCount() + count > Player.populationLimit) {
            return { success: false, message: '人口不足' };
        }

        const cost: { [key: string]: number } = {};
        cost[ResourceType.GOLD] = data.gold * count;
        cost[ResourceType.WOOD] = data.wood * count;
        cost[ResourceType.FOOD] = data.food * count;

        if (!ResourceManager.hasEnoughResources(cost)) {
            return { success: false, message: '资源不足' };
        }

        ResourceManager.consumeResources(cost);

        for (let i = 0; i < count; i++) {
            const soldier = new SoldierModel(type);
            soldier.status = SoldierStatus.TRAINING;
            this.trainingQueue.push(soldier);
        }

        this.processQueue();
        EventManager.emit(GameEvent.SOLDIER_TRAIN_START, { type, count });
        return { success: true, message: `开始训练${count}个${data.name}` };
    }

    private processQueue(): void {
        if (this.trainingQueue.length === 0) return;

        const soldier = this.trainingQueue[0];
        const data = SOLDIER_DATA[soldier.type];

        TimerManager.startTimer(
            'train_' + soldier.id,
            data.time,
            () => {
                soldier.status = SoldierStatus.IDLE;
                this.soldiers.push(soldier);
                Player.population++;
                EventManager.emit(GameEvent.SOLDIER_TRAIN_COMPLETE, soldier);
                this.trainingQueue.shift();
                this.processQueue();
            }
        );
    }
}

export const SoldierManager = new SoldierManagerClass();
