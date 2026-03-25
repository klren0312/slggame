/**
 * 建筑管理器 - 简化版
 */

import { BuildingType, BUILDING_DATA, ResourceType } from '../config/GameConfig';
import { BuildingModel, BuildingStatus } from '../models/BuildingModel';
import { Player } from '../models/PlayerModel';
import { ResourceManager } from './ResourceManager';
import { TimerManager } from '../core/TimerManager';
import { EventManager, GameEvent } from '../core/EventManager';

class BuildingManagerClass {
    private buildings: BuildingModel[] = [];

    getAllBuildings(): BuildingModel[] {
        return this.buildings;
    }

    getBarracksCount(): number {
        return this.buildings.filter(b => b.type === BuildingType.BARRACKS && b.isBuilt).length;
    }

    hasAvailableBarracks(): boolean {
        return this.getBarracksCount() > 0;
    }

    startBuilding(type: BuildingType): { success: boolean; message: string } {
        const data = BUILDING_DATA[type];

        const cost: { [key: string]: number } = {};
        cost[ResourceType.GOLD] = data.gold;
        cost[ResourceType.WOOD] = data.wood;
        cost[ResourceType.STONE] = data.stone;

        if (!ResourceManager.hasEnoughResources(cost)) {
            return { success: false, message: '资源不足' };
        }

        ResourceManager.consumeResources(cost);

        const building = new BuildingModel(type);
        building.status = BuildingStatus.BUILDING;
        this.buildings.push(building);

        TimerManager.startTimer(
            'build_' + building.id,
            data.time,
            () => {
                building.isBuilt = true;
                building.status = BuildingStatus.IDLE;
                EventManager.emit(GameEvent.BUILDING_COMPLETE, building);
            },
            (progress) => {
                building.progress = progress;
            }
        );

        EventManager.emit(GameEvent.BUILDING_START, building);
        return { success: true, message: `开始建造${data.name}` };
    }
}

export const BuildingManager = new BuildingManagerClass();
