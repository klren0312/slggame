/**
 * 战斗管理器 - 简化版
 */

import { MARCH_TIME } from '../config/GameConfig';
import { SoldierModel, SoldierStatus } from '../models/SoldierModel';
import { SoldierManager } from './SoldierManager';
import { ResourceManager } from './ResourceManager';
import { TimerManager } from '../core/TimerManager';
import { EventManager, GameEvent } from '../core/EventManager';
import { ResourceType } from '../config/GameConfig';

interface BattleResult {
    victory: boolean;
    playerLosses: number;
    rewards: { [key: string]: number };
}

class BattleManagerClass {
    private isBattling: boolean = false;
    private marchProgress: number = 0;

    isInBattle(): boolean {
        return this.isBattling;
    }

    getMarchProgress(): number {
        return this.marchProgress;
    }

    startBattle(difficulty: number): { success: boolean; message: string } {
        if (this.isBattling) {
            return { success: false, message: '已有战斗进行中' };
        }

        const soldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === SoldierStatus.IDLE);

        if (soldiers.length === 0) {
            return { success: false, message: '没有可用士兵' };
        }

        this.isBattling = true;
        this.marchProgress = 0;

        // 标记士兵为战斗中
        soldiers.forEach(s => s.status = SoldierStatus.TRAINING);

        TimerManager.startTimer(
            'march',
            MARCH_TIME,
            () => {
                const result = this.calculateBattle(soldiers, difficulty);
                this.processResult(result, soldiers);
                EventManager.emit(GameEvent.BATTLE_END, result);
                this.isBattling = false;
            },
            (progress) => {
                this.marchProgress = progress;
            }
        );

        EventManager.emit(GameEvent.BATTLE_START, {});
        return { success: true, message: `军队出发，预计${MARCH_TIME}秒后到达` };
    }

    private calculateBattle(soldiers: SoldierModel[], difficulty: number): BattleResult {
        const enemyStrength = [3, 5, 8, 10][difficulty] || 3;
        const playerStrength = soldiers.length;

        const victory = playerStrength > enemyStrength;
        const losses = victory ? Math.floor(soldiers.length * 0.2) : soldiers.length;

        return {
            victory,
            playerLosses: losses,
            rewards: victory ? {
                [ResourceType.GOLD]: 100 + difficulty * 50,
                [ResourceType.WOOD]: 50 + difficulty * 25,
            } : {},
        };
    }

    private processResult(result: BattleResult, soldiers: SoldierModel[]): void {
        // 移除阵亡士兵
        for (let i = 0; i < result.playerLosses && i < soldiers.length; i++) {
            soldiers[i].status = SoldierStatus.IDLE;
        }

        // 发放奖励
        if (result.victory) {
            ResourceManager.addResources(result.rewards);
        }
    }
}

export const BattleManager = new BattleManagerClass();
