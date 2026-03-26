/**
 * 蓝牙对战同步管理器
 * 处理蓝牙连接下的游戏状态同步
 */

import { BluetoothManager } from './BluetoothManager';
import { BluetoothState } from './BluetoothConfig';
import { MessageType } from './NetworkConfig';
import { ResourceManager } from '../managers/ResourceManager';
import { BuildingManager } from '../managers/BuildingManager';
import { SoldierManager } from '../managers/SoldierManager';
import { EventManager, GameEvent } from '../core/EventManager';
import { ResourceType, BuildingType, SoldierType, SOLDIER_DATA } from '../config/GameConfig';

// 对战状态
export enum BattleState {
    IDLE = 'idle',
    WAITING = 'waiting',
    CONNECTED = 'connected',
    PLAYING = 'playing',
    ENDED = 'ended',
}

// 回调类型
type StateCallback = (state: BattleState) => void;
type DataCallback = (data: any) => void;

class BluetoothBattleSyncClass {
    private state: BattleState = BattleState.IDLE;
    private onStateChange: StateCallback | null = null;
    private onOpponentUpdate: DataCallback | null = null;
    private onAttackReceived: DataCallback | null = null;

    // 对手信息
    private opponentName: string = '';
    private opponentData: any = null;

    /**
     * 初始化
     */
    init(callbacks: {
        onStateChange?: StateCallback;
        onOpponentUpdate?: DataCallback;
        onAttackReceived?: DataCallback;
    }): void {
        this.onStateChange = callbacks.onStateChange || null;
        this.onOpponentUpdate = callbacks.onOpponentUpdate || null;
        this.onAttackReceived = callbacks.onAttackReceived || null;

        // 监听蓝牙状态变化
        BluetoothManager.onStateChange(this.onBluetoothStateChange.bind(this));

        // 注册消息处理
        BluetoothManager.on('sync_resources', this.onSyncResources.bind(this));
        BluetoothManager.on('sync_soldiers', this.onSyncSoldiers.bind(this));
        BluetoothManager.on('attack', this.onAttack.bind(this));
        BluetoothManager.on('battle_result', this.onBattleResult.bind(this));
        BluetoothManager.on('chat', this.onChat.bind(this));

        console.log('[蓝牙对战] 初始化完成');
    }

    /**
     * 开始等待连接
     */
    startWaiting(): void {
        this.setState(BattleState.WAITING);
    }

    /**
     * 连接成功
     */
    onConnected(opponentName: string): void {
        this.opponentName = opponentName;
        this.setState(BattleState.CONNECTED);
        console.log(`[蓝牙对战] 与 ${opponentName} 建立连接`);
    }

    /**
     * 开始对战
     */
    startBattle(): void {
        this.setState(BattleState.PLAYING);
    }

    /**
     * 同步资源
     */
    async syncResources(): Promise<void> {
        const resources = ResourceManager.getAllResources();
        await BluetoothManager.send('sync_resources', {
            gold: resources[ResourceType.GOLD],
            wood: resources[ResourceType.WOOD],
            stone: resources[ResourceType.STONE],
            food: resources[ResourceType.FOOD],
        });
    }

    /**
     * 同步士兵
     */
    async syncSoldiers(): Promise<void> {
        const soldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');

        const countMap = new Map<SoldierType, number>();
        soldiers.forEach(s => {
            const count = countMap.get(s.type) || 0;
            countMap.set(s.type, count + 1);
        });

        const soldierList: { type: string; count: number }[] = [];
        countMap.forEach((count, type) => {
            soldierList.push({ type, count });
        });

        await BluetoothManager.send('sync_soldiers', { soldiers: soldierList });
    }

    /**
     * 发起攻击
     */
    async attackOpponent(): Promise<void> {
        const soldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');

        if (soldiers.length === 0) {
            console.warn('[蓝牙对战] 没有可用士兵');
            return;
        }

        // 统计士兵
        const countMap = new Map<SoldierType, number>();
        soldiers.forEach(s => {
            const count = countMap.get(s.type) || 0;
            countMap.set(s.type, count + 1);
        });

        const soldierList: { type: string; count: number }[] = [];
        countMap.forEach((count, type) => {
            soldierList.push({ type, count });
        });

        // 发送攻击消息
        await BluetoothManager.send('attack', {
            attacker: 'me',
            soldiers: soldierList,
            timestamp: Date.now(),
        });

        console.log(`[蓝牙对战] 发起攻击，派出 ${soldiers.length} 名士兵`);
    }

    /**
     * 发送聊天消息
     */
    async sendChat(message: string): Promise<void> {
        await BluetoothManager.send('chat', { message });
    }

    // ========== 消息处理 ==========

    private onBluetoothStateChange(state: BluetoothState): void {
        console.log('[蓝牙对战] 蓝牙状态变化:', state);

        if (state === BluetoothState.CONNECTED) {
            this.onConnected('对手');
        } else if (state === BluetoothState.DISCONNECTED) {
            this.setState(BattleState.ENDED);
        }
    }

    private onSyncResources(msg: any): void {
        this.opponentData = {
            ...this.opponentData,
            resources: msg.data,
        };

        if (this.onOpponentUpdate) {
            this.onOpponentUpdate({
                type: 'resources',
                data: msg.data,
            });
        }
    }

    private onSyncSoldiers(msg: any): void {
        const soldiers = msg.data.soldiers || [];
        let total = 0;
        soldiers.forEach((s: any) => {
            total += s.count;
        });

        this.opponentData = {
            ...this.opponentData,
            soldiers: total,
        };

        if (this.onOpponentUpdate) {
            this.onOpponentUpdate({
                type: 'soldiers',
                data: { total, list: soldiers },
            });
        }
    }

    private onAttack(msg: any): void {
        console.log('[蓝牙对战] 受到攻击!', msg.data);

        const attackerSoldiers = msg.data.soldiers || [];
        let attackerPower = 0;
        attackerSoldiers.forEach((s: any) => {
            const data = SOLDIER_DATA[s.type as SoldierType];
            if (data) {
                attackerPower += (data.attack || 10) * (s.count || 1);
            }
        });

        // 计算防御
        const mySoldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');
        let defenderPower = mySoldiers.length * 10;

        // 判断胜负
        const attackerWin = attackerPower > defenderPower * 0.8;
        const defenderLosses = attackerWin ?
            mySoldiers.length :
            Math.floor(mySoldiers.length * 0.3);

        // 计算战利品
        const resourcesStolen: { [key: string]: number } = {};
        if (attackerWin) {
            const res = ResourceManager.getAllResources();
            resourcesStolen[ResourceType.GOLD] = Math.floor(res[ResourceType.GOLD] * 0.2);
            resourcesStolen[ResourceType.WOOD] = Math.floor(res[ResourceType.WOOD] * 0.2);
            ResourceManager.consumeResources(resourcesStolen);
        }

        // 发送结果
        BluetoothManager.send('battle_result', {
            attackerWin,
            defenderLosses,
            resourcesStolen,
        });

        // 触发事件
        EventManager.emit(GameEvent.BATTLE_END, {
            victory: !attackerWin,
            playerLosses: defenderLosses,
            rewards: {},
        });

        if (this.onAttackReceived) {
            this.onAttackReceived({
                soldiers: attackerSoldiers,
                result: { attackerWin, defenderLosses }
            });
        }
    }

    private onBattleResult(msg: any): void {
        console.log('[蓝牙对战] 战斗结果:', msg.data);

        const result = msg.data;

        if (result.attackerWin && result.resourcesStolen) {
            ResourceManager.addResources(result.resourcesStolen);
        }

        EventManager.emit(GameEvent.BATTLE_END, {
            victory: result.attackerWin,
            playerLosses: result.attackerLosses || 0,
            rewards: result.attackerWin ? result.resourcesStolen : {},
        });

        if (this.onOpponentUpdate) {
            this.onOpponentUpdate({
                type: 'battle_result',
                data: result,
            });
        }
    }

    private onChat(msg: any): void {
        console.log('[蓝牙对战] 收到消息:', msg.data.message);

        if (this.onOpponentUpdate) {
            this.onOpponentUpdate({
                type: 'chat',
                data: msg.data,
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
     * 获取对手信息
     */
    getOpponentData(): any {
        return this.opponentData;
    }

    /**
     * 结束对战
     */
    endBattle(): void {
        this.setState(BattleState.ENDED);
        BluetoothManager.disconnect();
    }

    /**
     * 重置
     */
    reset(): void {
        this.state = BattleState.IDLE;
        this.opponentName = '';
        this.opponentData = null;
    }
}

export const BluetoothBattleSync = new BluetoothBattleSyncClass();
