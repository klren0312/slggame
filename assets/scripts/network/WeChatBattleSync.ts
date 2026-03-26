/**
 * 微信小程序对战同步管理器
 */

import { WeChatAdapterManager } from './WeChatAdapterManager';
import { WeChatConnectionState, WeChatMessageType } from './WeChatConfig';
import { ResourceManager } from '../managers/ResourceManager';
import { BuildingManager } from '../managers/BuildingManager';
import { SoldierManager } from '../managers/SoldierManager';
import { EventManager, GameEvent } from '../core/EventManager';
import { ResourceType, BuildingType, SoldierType, SOLDIER_DATA } from '../config/GameConfig';

// 对战状态
export enum WeChatBattleState {
    IDLE = 'idle',
    DISCOVERING = 'discovering',
    WAITING = 'waiting',
    CONNECTED = 'connected',
    PLAYING = 'playing',
    ENDED = 'ended',
}

type StateCallback = (state: WeChatBattleState) => void;
type DeviceCallback = (devices: any[]) => void;
type DataCallback = (data: any) => void;

class WeChatBattleSyncClass {
    private state: WeChatBattleState = WeChatBattleState.IDLE;

    private onStateChange: StateCallback | null = null;
    private onDeviceFound: DeviceCallback | null = null;
    private onOpponentUpdate: DataCallback | null = null;
    private onAttackReceived: DataCallback | null = null;

    // 对手数据
    private opponentData: any = null;

    /**
     * 初始化
     */
    init(callbacks: {
        onStateChange?: StateCallback;
        onDeviceFound?: DeviceCallback;
        onOpponentUpdate?: DataCallback;
        onAttackReceived?: DataCallback;
    }): void {
        this.onStateChange = callbacks.onStateChange || null;
        this.onDeviceFound = callbacks.onDeviceFound || null;
        this.onOpponentUpdate = callbacks.onOpponentUpdate || null;
        this.onAttackReceived = callbacks.onAttackReceived || null;

        // 监听连接状态变化
        WeChatAdapterManager.onStateChange(this.onConnectionStateChange.bind(this));

        // 注册消息处理器
        WeChatAdapterManager.on(WeChatMessageType.JOIN, this.onJoin.bind(this));
        WeChatAdapterManager.on(WeChatMessageType.SYNC_RESOURCES, this.onSyncResources.bind(this));
        WeChatAdapterManager.on(WeChatMessageType.SYNC_SOLDIERS, this.onSyncSoldiers.bind(this));
        WeChatAdapterManager.on(WeChatMessageType.ATTACK, this.onAttack.bind(this));
        WeChatAdapterManager.on(WeChatMessageType.BATTLE_RESULT, this.onBattleResult.bind(this));

        // 监听游戏事件
        EventManager.on(GameEvent.RESOURCE_CHANGED, () => this.updateMyInfo());
        EventManager.on(GameEvent.BUILDING_COMPLETE, () => {
            this.updateMyInfo();
            this.syncResources();
        });
        EventManager.on(GameEvent.SOLDIER_TRAIN_COMPLETE, () => {
            this.updateMyInfo();
            this.syncSoldiers();
        });

        console.log('[微信对战] 初始化完成');
    }

    /**
     * 开始发现设备
     */
    async startDiscovery(): Promise<{ success: boolean; message: string }> {
        this.setState(WeChatBattleState.DISCOVERING);

        const result = await WeChatAdapterManager.startDiscovery();
        return result;
    }

    /**
     * 停止发现
     */
    stopDiscovery(): void {
        WeChatAdapterManager.stopDiscovery();
        this.setState(WeChatBattleState.IDLE);
    }

    /**
     * 获取发现的设备
     */
    getDevices(): any[] {
        return WeChatAdapterManager.getDiscoveredDevices();
    }

    /**
     * 开始广播（作为主机）
     */
    async startAdvertising(): Promise<{ success: boolean; message: string }> {
        this.setState(WeChatBattleState.WAITING);
        const result = await WeChatAdapterManager.startAdvertising();
        return result;
    }

    /**
     * 连接到设备
     */
    async connect(device: any): Promise<{ success: boolean; message: string }> {
        const result = await WeChatAdapterManager.connect(device);

        if (result.success) {
            this.setState(WeChatBattleState.CONNECTED);
        }

        return result;
    }

    /**
     * 开始对战
     */
    startBattle(): void {
        this.setState(WeChatBattleState.PLAYING);
        console.log('[微信对战] 对战开始！');
    }

    /**
     * 断开连接
     */
    disconnect(): void {
        WeChatAdapterManager.disconnect();
        this.setState(WeChatBattleState.IDLE);
        this.opponentData = null;
    }

    // ==================== 数据同步 ====================

    /**
     * 同步资源
     */
    syncResources(): void {
        const resources = ResourceManager.getAllResources();
        WeChatAdapterManager.send(WeChatMessageType.SYNC_RESOURCES, {
            gold: resources[ResourceType.GOLD],
            wood: resources[ResourceType.WOOD],
            stone: resources[ResourceType.STONE],
            food: resources[ResourceType.FOOD],
        });
    }

    /**
     * 同步士兵
     */
    syncSoldiers(): void {
        const soldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');

        const countMap = new Map<SoldierType, number>();
        soldiers.forEach(s => {
            const count = countMap.get(s.type) || 0;
            countMap.set(s.type, count + 1);
        });

        const list: { type: string; count: number }[] = [];
        countMap.forEach((count, type) => {
            list.push({ type, count });
        });

        WeChatAdapterManager.send(WeChatMessageType.SYNC_SOLDIERS, { soldiers: list });
    }

    /**
     * 攻击对手
     */
    attackOpponent(): void {
        const soldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');

        if (soldiers.length === 0) {
            console.warn('[微信对战] 没有可用士兵');
            return;
        }

        const countMap = new Map<SoldierType, number>();
        soldiers.forEach(s => {
            const count = countMap.get(s.type) || 0;
            countMap.set(s.type, count + 1);
        });

        const list: { type: string; count: number }[] = [];
        countMap.forEach((count, type) => {
            list.push({ type, count });
        });

        WeChatAdapterManager.send(WeChatMessageType.ATTACK, {
            soldiers: list,
            timestamp: Date.now(),
        });

        console.log(`[微信对战] 发起攻击，派出 ${soldiers.length} 名士兵`);
    }

    // ==================== 消息处理 ====================

    private onConnectionStateChange(state: WeChatConnectionState): void {
        console.log('[微信对战] 连接状态变化:', state);

        switch (state) {
            case WeChatConnectionState.CONNECTED:
                this.setState(WeChatBattleState.CONNECTED);
                break;
            case WeChatConnectionState.DISCONNECTED:
                this.setState(WeChatBattleState.ENDED);
                break;
            case WeChatConnectionState.ERROR:
                this.setState(WeChatBattleState.ENDED);
                break;
        }
    }

    private onJoin(msg: any): void {
        console.log('[微信对战] 对手加入:', msg.senderName);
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
        soldiers.forEach((s: any) => total += s.count);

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
        console.log('[微信对战] 受到攻击:', msg.data);

        const attackerSoldiers = msg.data.soldiers || [];
        let attackerPower = 0;
        attackerSoldiers.forEach((s: any) => {
            const data = SOLDIER_DATA[s.type as SoldierType];
            if (data) {
                attackerPower += (data.attack || 10) * s.count;
            }
        });

        const mySoldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');
        const defenderPower = mySoldiers.length * 10;

        const attackerWin = attackerPower > defenderPower * 0.8;
        const defenderLosses = attackerWin ?
            mySoldiers.length :
            Math.floor(mySoldiers.length * 0.3);

        // 资源被抢夺
        const resourcesStolen: { [key: string]: number } = {};
        if (attackerWin) {
            const res = ResourceManager.getAllResources();
            resourcesStolen[ResourceType.GOLD] = Math.floor(res[ResourceType.GOLD] * 0.2);
            resourcesStolen[ResourceType.WOOD] = Math.floor(res[ResourceType.WOOD] * 0.2);
            ResourceManager.consumeResources(resourcesStolen);
        }

        // 发送结果
        WeChatAdapterManager.send(WeChatMessageType.BATTLE_RESULT, {
            attackerWin,
            defenderLosses,
            resourcesStolen,
        });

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
        console.log('[微信对战] 战斗结果:', msg.data);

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

    /**
     * 更新我的信息
     */
    private updateMyInfo(): void {
        // 可以在这里触发UI更新
    }

    /**
     * 设置状态
     */
    private setState(state: WeChatBattleState): void {
        this.state = state;
        if (this.onStateChange) {
            this.onStateChange(state);
        }
    }

    /**
     * 获取状态
     */
    getState(): WeChatBattleState {
        return this.state;
    }

    /**
     * 获取对手数据
     */
    getOpponentData(): any {
        return this.opponentData;
    }
}

export const WeChatBattleSync = new WeChatBattleSyncClass();
