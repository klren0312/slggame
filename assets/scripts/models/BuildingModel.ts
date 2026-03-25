/**
 * 建筑数据 - 简化版
 */

import { BuildingType } from '../config/GameConfig';

export enum BuildingStatus {
    IDLE = 'idle',
    BUILDING = 'building',
    PRODUCING = 'producing',
}

export class BuildingModel {
    id: string;
    type: BuildingType;
    name: string;
    status: BuildingStatus = BuildingStatus.IDLE;
    progress: number = 0;
    isBuilt: boolean = false;

    constructor(type: BuildingType) {
        this.id = 'building_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        this.type = type;
        this.name = type;
    }
}
