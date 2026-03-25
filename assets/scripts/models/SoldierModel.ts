/**
 * 士兵数据 - 简化版
 */

import { SoldierType } from '../config/GameConfig';

export enum SoldierStatus {
    IDLE = 'idle',
    TRAINING = 'training',
}

export class SoldierModel {
    id: string;
    type: SoldierType;
    status: SoldierStatus = SoldierStatus.IDLE;
    progress: number = 0;

    constructor(type: SoldierType) {
        this.id = 'soldier_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        this.type = type;
    }
}
