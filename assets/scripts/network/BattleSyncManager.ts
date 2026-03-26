/**
 * 对战同步管理器
 * 负责同步双方的游戏状态
 */

import { MessageType, PlayerInfo, NetworkMessage } from './NetworkConfig';
import { NetworkManager } from './NetworkManager';
import { ResourceManager } from '../managers/ResourceManager';
import { BuildingManager } from '../managers/BuildingManager';
import { SoldierManager } from '../managers/SoldierManager';
import { EventManager, GameEvent } from '../core/EventManager';
import { ResourceType, BuildingType, SoldierType, BUILDING_DATA, SOLDIER_DATA } from '../config/GameConfig';

// 对战状态
export enum BattleState {
    NONE = 'none',           // 未开始
    WAITING = 'waiting',     // 等待对手
    READY = 'ready',         // 准备就绪
    PLAYING = 'playing',     // 对战中
    ENDED = 'ended',         // 已结束
}

// 同步回调
type SyncCallback = (data: any) => void;

class BattleSyncManagerClass {
    private state: BattleState = BattleState.NONE;
    private onStateChange: ((state: BattleState) => void) | null = null;
    private onOpponentUpdate: SyncCallback | null = null;
    private onAttackReceived: SyncCallback | null = null;

    /**
     * 初始化对战同步
     */
    init(callbacks: {
        onStateChange?: (state: BattleState) => void;
        onOpponentUpdate?: (data: any) => void;
        onAttackReceived?: (data: any) => void;
    }): void {
        this.onStateChange = callbacks.onStateChange || null;
        this.onOpponentUpdate = callbacks.onOpponentUpdate || null;
        this.onAttackReceived = callbacks.onAttackReceived || null;

        // 注册网络消息处理
        NetworkManager.on(MessageType.PLAYER_READY, this.onPlayerReady.bind(this));
        NetworkManager.on(MessageType.SYNC_RESOURCES, this.onSyncResources.bind(this));
        NetworkManager.on(MessageType.SYNC_BUILDING, this.onSyncBuilding.bind(this));
        NetworkManager.on(MessageType.SYNC_SOLDIER, this.onSyncSoldier.bind(this));
        NetworkManager.on(MessageType.ATTACK_PLAYER, this.onAttackPlayer.bind(this));
        NetworkManager.on(MessageType.BATTLE_RESULT, this.onBattleResult.bind(this));

        console.log('[对战同步] 初始化完成');
    }

    /**
     * 开始匹配
     */
    startMatch(): void {
        this.setState(BattleState.WAITING);
    }

    /**
     * 准备就绪
     */
    setReady(): void {
        NetworkManager.send(MessageType.PLAYER_READY, {
            playerId: NetworkManager.getStatus().playerId
        });

        this.setState(BattleState.READY);
    }

    /**
     * 开始对战
     */
    startBattle(): void {
        this.setState(BattleState.PLAYING);
        console.log('[对战同步] 对战开始！');
    }

    /**
     * 同步资源
     */
    syncResources(): void {
        const resources = ResourceManager.getAllResources();
        NetworkManager.send(MessageType.SYNC_RESOURCES, {
            gold: resources[ResourceType.GOLD],
            wood: resources[ResourceType.WOOD],
            stone: resources[ResourceType.STONE],
            food: resources[ResourceType.FOOD],
        });
    }

    /**
     * 同步建筑
     */
    syncBuildings(): void {
        const buildings = BuildingManager.getAllBuildings().map(b => ({
            type: b.type,
            status: b.status,
            progress: b.progress,
            isBuilt: b.isBuilt,
        }));

        NetworkManager.send(MessageType.SYNC_BUILDING, { buildings });
    }

    /**
     * 同步士兵
     */
    syncSoldiers(): void {
        const soldiers = SoldierManager.getAllSoldiers().map(s => ({
            type: s.type,
            status: s.status,
        }));

        NetworkManager.send(MessageType.SYNC_SOLDIER, { soldiers });
    }

    /**
     * 攻击对手
     */
    attackOpponent(attackerSoldiers: { type: string; count: number }[]): void {
        NetworkManager.send(MessageType.ATTACK_PLAYER, {
            attackerId: NetworkManager.getStatus().playerId,
            soldiers: attackerSoldiers,
            timestamp: Date.now(),
        });
    }

    /**
     * 发送战斗结果
     */
    sendBattleResult(result: {
        attackerWin: boolean;
        attackerLosses: number;
        defenderLosses: number;
        resourcesStolen: { [key: string]: number };
    }): void {
        NetworkManager.send(MessageType.BATTLE_RESULT, result);
    }

    // ========== 消息处理 ==========

    private onPlayerReady(msg: NetworkMessage): void {
        console.log('[对战同步] 对手已准备:', msg.data.playerId);

        if (this.state === BattleState.READY) {
            this.startBattle();
        }
    }

    private onSyncResources(msg: NetworkMessage): void {
        if (this.onOpponentUpdate) {
            this.onOpponentUpdate({
                type: 'resources',
                data: msg.data
            });
        }
    }

    private onSyncBuilding(msg: NetworkMessage): void {
        if (this.onOpponentUpdate) {
            this.onOpponentUpdate({
                type: 'buildings',
                data: msg.data.buildings
            });
        }
    }

    private onSyncSoldier(msg: NetworkMessage): void {
        if (this.onOpponentUpdate) {
            this.onOpponentUpdate({
                type: 'soldiers',
                data: msg.data.soldiers
            });
        }
    }

    private onAttackPlayer(msg: NetworkMessage): void {
        console.log('[对战同步] 受到攻击!', msg.data);

        // 计算防御方的防御力
        const mySoldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');

        const attackerSoldiers = msg.data.soldiers || [];
        let attackerPower = 0;
        attackerSoldiers.forEach((s: any) => {
            const data = SOLDIER_DATA[s.type as SoldierType];
            if (data) {
                attackerPower += (data.attack || 10) * (s.count || 1);
            }
        });

        let defenderPower = mySoldiers.length * 10; // 简化计算

        const attackerWin = attackerPower > defenderPower * 0.8;

        // 计算损失
        const attackerLosses = attackerWin ?
            Math.floor(attackerSoldiers.length * 0.2) :
            attackerSoldiers.length;
        const defenderLosses = attackerWin ?
            mySoldiers.length :
            Math.floor(mySoldiers.length * 0.3);

        // 资源被抢夺
        const resourcesStolen: { [key: string]: number } = {};
        if (attackerWin) {
            const res = ResourceManager.getAllResources();
            resourcesStolen[ResourceType.GOLD] = Math.floor(res[ResourceType.GOLD] * 0.2);
            resourcesStolen[ResourceType.WOOD] = Math.floor(res[ResourceType.WOOD] * 0.2);

            // 扣除资源
            ResourceManager.consumeResources(resourcesStolen);
        }

        // 发送结果
        this.sendBattleResult({
            attackerWin,
            attackerLosses,
            defenderLosses,
            resourcesStolen,
        });

        // 触发事件
        EventManager.emit(GameEvent.BATTLE_END, {
            victory: !attackerWin,
            playerLosses: defenderLosses,
            rewards: attackerWin ? {} : resourcesStolen,
        });

        if (this.onAttackReceived) {
            this.onAttackReceived({
                attackerId: msg.data.attackerId,
                soldiers: attackerSoldiers,
                result: { attackerWin, defenderLosses }
            });
        }
    }

    private onBattleResult(msg: NetworkMessage): void {
        console.log('[对战同步] 战斗结果:', msg.data);

        const result = msg.data;
        const isAttacker = result.attackerId === NetworkManager.getStatus().playerId;

        if (isAttacker) {
            // 我是攻击方
            EventManager.emit(GameEvent.BATTLE_END, {
                victory: result.attackerWin,
                playerLosses: result.attackerLosses,
                rewards: result.attackerWin ? result.resourcesStolen : {},
            });

            if (result.attackerWin && result.resourcesStolen) {
                ResourceManager.addResources(result.resourcesStolen);
            }
        }

        if (this.onOpponentUpdate) {
            this.onOpponentUpdate({
                type: 'battle_result',
                data: result
            });
        }
    }

    /**
     * 设置状态
     */
    private setState(state: BattleState): void {
        this.state = state;
        if (this.onStateChange) {
            this.onStateChange(state);
        }
    }

    /**
     * 获取状态
     */
    getState(): BattleState {
        return this.state;
    }

    /**
     * 结束对战
     */
    endBattle(): void {
        this.setState(BattleState.ENDED);
        NetworkManager.disconnect();
    }

    /**
     * 重置
     */
    reset(): void {
        this.state = BattleState.NONE;
        this.onStateChange = null;
        this.onOpponentUpdate = null;
        this.onAttackReceived = null;
    }
}

export const BattleSyncManager = new BattleSyncManagerClass();
