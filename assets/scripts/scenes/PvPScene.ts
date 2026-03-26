/**
 * PvP对战场景
 * 局域网对战界面
 */

import { _decorator, Component, Node, Label, Button, EditBox, Color, UITransform } from 'cc';
import { NetworkManager } from '../network/NetworkManager';
import { BattleSyncManager, BattleState } from '../network/BattleSyncManager';
import { MessageType } from '../network/NetworkConfig';
import { TimerManager } from '../core/TimerManager';
import { EventManager, GameEvent } from '../core/EventManager';
import { ResourceManager } from '../managers/ResourceManager';
import { BuildingManager } from '../managers/BuildingManager';
import { SoldierManager } from '../managers/SoldierManager';
import { BattleManager } from '../managers/BattleManager';
import { ResourceType, BuildingType, SoldierType, BUILDING_DATA, SOLDIER_DATA } from '../config/GameConfig';

const { ccclass, property } = _decorator;

@ccclass('PvPScene')
export class PvPScene extends Component {
    // UI状态
    private isOnline: boolean = false;
    private opponentData: any = null;

    // UI节点引用
    private statusLabel: Label | null = null;
    private myInfoNode: Node | null = null;
    private opponentInfoNode: Node | null = null;
    private actionPanel: Node | null = null;

    start() {
        console.log('=== PvP对战模式 ===');
        this.initNetwork();
        this.createUI();
    }

    update(dt: number) {
        TimerManager.update(dt);
    }

    initNetwork() {
        // 初始化网络
        NetworkManager.init('玩家' + Math.floor(Math.random() * 1000));

        // 初始化对战同步
        BattleSyncManager.init({
            onStateChange: this.onBattleStateChange.bind(this),
            onOpponentUpdate: this.onOpponentUpdate.bind(this),
            onAttackReceived: this.onAttackReceived.bind(this),
        });

        // 监听事件
        EventManager.on(GameEvent.RESOURCE_CHANGED, () => this.updateMyInfo());
        EventManager.on(GameEvent.BUILDING_COMPLETE, () => {
            this.updateMyInfo();
            BattleSyncManager.syncBuildings();
        });
        EventManager.on(GameEvent.SOLDIER_TRAIN_COMPLETE, () => {
            this.updateMyInfo();
            BattleSyncManager.syncSoldiers();
        });
    }

    createUI() {
        // 标题
        this.createLabel('【PvP局域网对战】', 0, 280, 28, Color.WHITE);

        // 状态显示
        this.statusLabel = this.createLabel('离线模式', 0, 240, 20, Color.YELLOW);

        // ===== 连接区域 =====
        this.createLabel('--- 网络连接 ---', 0, 200, 18, Color.CYAN);

        // 玩家名称输入
        this.createLabel('玩家名称:', -200, 170, 16, Color.WHITE);
        this.createEditBox('玩家' + Math.floor(Math.random() * 1000), 50, 170, 'playerName');

        // 创建房间按钮
        this.createBtn('创建房间 (主机)', -150, 130, () => this.createRoom());

        // IP输入框
        this.createLabel('主机IP:', -200, 90, 16, Color.WHITE);
        this.createEditBox('192.168.1.100', 50, 90, 'serverIP');

        // 加入房间按钮
        this.createBtn('加入房间', 150, 130, () => this.joinRoom());

        // 断开连接按钮
        this.createBtn('断开连接', 0, 50, () => this.disconnect());

        // ===== 我的区域 =====
        this.createLabel('【我的基地】', -300, 0, 22, Color.GREEN);

        // 资源显示
        this.createLabel('金币: 1000', -400, -30, 16, new Color(255, 215, 0), 'myGold');
        this.createLabel('木材: 500', -300, -30, 16, new Color(139, 90, 43), 'myWood');
        this.createLabel('石材: 300', -200, -30, 16, new Color(128, 128, 128), 'myStone');

        // 建筑按钮
        this.createBtn('建兵营', -400, -70, () => this.build(BuildingType.BARRACKS));
        this.createBtn('建伐木场', -300, -70, () => this.build(BuildingType.LUMBER_MILL));
        this.createBtn('建采石场', -200, -70, () => this.build(BuildingType.QUARRY));

        // 士兵按钮
        this.createBtn('训步兵', -400, -110, () => this.train(SoldierType.INFANTRY));
        this.createBtn('训弓箭手', -300, -110, () => this.train(SoldierType.ARCHER));
        this.createBtn('训骑兵', -200, -110, () => this.train(SoldierType.CAVALRY));

        // 我的士兵数
        this.createLabel('士兵: 0', -300, -150, 18, Color.WHITE, 'mySoldiers');

        // ===== 对手区域 =====
        this.createLabel('【对手信息】', 300, 0, 22, Color.RED);

        this.createLabel('等待对手连接...', 300, -30, 16, new Color(150, 150, 150), 'opponentStatus');

        // 对手资源
        this.createLabel('金币: ?', 200, -70, 16, new Color(255, 215, 0), 'oppGold');
        this.createLabel('木材: ?', 300, -70, 16, new Color(139, 90, 43), 'oppWood');
        this.createLabel('石材: ?', 400, -70, 16, new Color(128, 128, 128), 'oppStone');

        // 对手士兵
        this.createLabel('士兵: ?', 300, -110, 18, Color.WHITE, 'oppSoldiers');

        // ===== 攻击按钮 =====
        this.createLabel('--- 攻击对手 ---', 0, -180, 18, Color.RED);
        this.createBtn('侦查对手', -100, -220, () => this.scoutOpponent());
        this.createBtn('发动攻击!', 100, -220, () => this.attackOpponent());

        // 消息区域
        this.createLabel('', 0, -280, 18, Color.YELLOW, 'message');

        // 更新我的信息
        this.updateMyInfo();
    }

    // ========== 网络操作 ==========

    createRoom() {
        const nameInput = this.node.getChildByName('playerName');
        const name = nameInput?.getComponent(EditBox)?.string || '玩家';

        NetworkManager.init(name);
        const result = NetworkManager.createRoom();

        if (result.success) {
            this.isOnline = true;
            BattleSyncManager.startMatch();
            this.showMessage(`房间创建成功! 房间ID: ${result.roomId}`);
            this.showMessage('请让对方输入你的IP地址加入游戏');
            this.updateStatus('等待对手加入...', Color.YELLOW);

            // 模拟对手加入（测试用）
            this.simulateOpponentJoin();
        } else {
            this.showMessage(result.message);
        }
    }

    joinRoom() {
        const ipInput = this.node.getChildByName('serverIP');
        const ip = ipInput?.getComponent(EditBox)?.string || 'localhost';

        const nameInput = this.node.getChildByName('playerName');
        const name = nameInput?.getComponent(EditBox)?.string || '玩家';

        NetworkManager.init(name);

        this.showMessage(`正在连接 ${ip}...`);

        NetworkManager.joinRoom(ip).then(result => {
            if (result.success) {
                this.isOnline = true;
                this.showMessage('连接成功！');
                this.updateStatus('已连接', Color.GREEN);
                BattleSyncManager.setReady();
            } else {
                this.showMessage(result.message);
            }
        });
    }

    disconnect() {
        NetworkManager.disconnect();
        BattleSyncManager.reset();
        this.isOnline = false;
        this.opponentData = null;
        this.showMessage('已断开连接');
        this.updateStatus('离线模式', Color.YELLOW);
        this.updateOpponentInfo(null);
    }

    // 模拟对手加入（用于单人测试）
    simulateOpponentJoin() {
        setTimeout(() => {
            if (!this.isOnline) return;

            this.opponentData = {
                name: '模拟对手',
                gold: 800,
                wood: 400,
                stone: 200,
                soldiers: 3
            };

            this.updateOpponentInfo(this.opponentData);
            this.showMessage('对手已加入: 模拟对手');
            this.updateStatus('对战进行中', Color.GREEN);
            BattleSyncManager.startBattle();

        }, 2000);
    }

    // ========== 游戏操作 ==========

    build(type: BuildingType) {
        const result = BuildingManager.startBuilding(type);
        this.showMessage(result.message);
        BattleSyncManager.syncResources();
    }

    train(type: SoldierType) {
        const result = SoldierManager.startTraining(type, 1);
        this.showMessage(result.message);
        BattleSyncManager.syncResources();
    }

    scoutOpponent() {
        if (!this.isOnline || !this.opponentData) {
            this.showMessage('没有对手可侦查');
            return;
        }

        BattleSyncManager.syncResources();
        BattleSyncManager.syncBuildings();
        BattleSyncManager.syncSoldiers();

        this.showMessage(`侦查成功！对手有 ${this.opponentData.soldiers || '?'} 名士兵`);
    }

    attackOpponent() {
        if (!this.isOnline) {
            this.showMessage('请先连接对手');
            return;
        }

        const soldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');

        if (soldiers.length === 0) {
            this.showMessage('没有可用士兵');
            return;
        }

        // 统计士兵
        const soldierCounts: { type: string; count: number }[] = [];
        const countMap = new Map<SoldierType, number>();

        soldiers.forEach(s => {
            const count = countMap.get(s.type) || 0;
            countMap.set(s.type, count + 1);
        });

        countMap.forEach((count, type) => {
            soldierCounts.push({ type, count });
        });

        // 发起攻击
        BattleSyncManager.attackOpponent(soldierCounts);

        this.showMessage(`派出 ${soldiers.length} 名士兵攻击对手！`);

        // 模拟战斗结果（测试用）
        setTimeout(() => {
            const victory = Math.random() > 0.5;
            if (victory) {
                this.showMessage('攻击胜利！获得战利品！');
                ResourceManager.addResources({
                    [ResourceType.GOLD]: 100,
                    [ResourceType.WOOD]: 50,
                });
            } else {
                this.showMessage('攻击失败！损失惨重...');
            }
            this.updateMyInfo();
        }, 3000);
    }

    // ========== 回调处理 ==========

    onBattleStateChange(state: BattleState) {
        console.log('对战状态变化:', state);

        switch (state) {
            case BattleState.WAITING:
                this.updateStatus('等待对手...', Color.YELLOW);
                break;
            case BattleState.READY:
                this.updateStatus('准备就绪', Color.CYAN);
                break;
            case BattleState.PLAYING:
                this.updateStatus('对战进行中', Color.GREEN);
                break;
            case BattleState.ENDED:
                this.updateStatus('对战结束', Color.RED);
                break;
        }
    }

    onOpponentUpdate(data: any) {
        console.log('对手数据更新:', data);

        switch (data.type) {
            case 'resources':
                this.opponentData = {
                    ...this.opponentData,
                    gold: data.data.gold,
                    wood: data.data.wood,
                    stone: data.data.stone,
                };
                break;
            case 'soldiers':
                const soldiers = data.data || [];
                this.opponentData = {
                    ...this.opponentData,
                    soldiers: soldiers.length,
                };
                break;
        }

        this.updateOpponentInfo(this.opponentData);
    }

    onAttackReceived(data: any) {
        console.log('受到攻击:', data);
        this.showMessage(`受到 ${data.soldiers.length} 名士兵的攻击！`);

        if (data.result) {
            if (data.result.attackerWin) {
                this.showMessage('防御失败！损失惨重...');
            } else {
                this.showMessage('防御成功！击退敌人！');
            }
        }

        this.updateMyInfo();
    }

    // ========== UI辅助 ==========

    createLabel(text: string, x: number, y: number, size: number, color: Color, key?: string): Label {
        const node = new Node(key || 'Label');
        node.parent = this.node;
        node.setPosition(x, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(200, size + 10);

        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = size;
        label.lineHeight = size + 6;
        label.color = color;

        return label;
    }

    createBtn(text: string, x: number, y: number, cb: () => void) {
        const node = new Node('Btn');
        node.parent = this.node;
        node.setPosition(x, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(90, 30);

        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = 14;
        label.lineHeight = 18;
        label.color = Color.WHITE;

        const btn = node.addComponent(Button);
        btn.transition = Button.Transition.COLOR;
        btn.normalColor = new Color(80, 80, 80);
        btn.pressedColor = new Color(60, 60, 60);
        btn.hoverColor = new Color(100, 100, 100);

        node.on(Button.EventType.CLICK, cb, this);
        return node;
    }

    createEditBox(placeholder: string, x: number, y: number, key: string) {
        const node = new Node(key);
        node.parent = this.node;
        node.setPosition(x, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(150, 30);

        const editBox = node.addComponent(EditBox);
        editBox.string = placeholder;
        editBox.placeholder = placeholder;
        editBox.fontSize = 16;
        editBox.textColor = Color.WHITE;
        editBox.placeholderTextColor = new Color(150, 150, 150);

        return node;
    }

    updateStatus(text: string, color: Color) {
        if (this.statusLabel) {
            this.statusLabel.string = text;
            this.statusLabel.color = color;
        }
    }

    updateMyInfo() {
        const res = ResourceManager.getAllResources();

        const gold = this.node.getChildByName('myGold');
        const wood = this.node.getChildByName('myWood');
        const stone = this.node.getChildByName('myStone');
        const soldiers = this.node.getChildByName('mySoldiers');

        gold?.getComponent(Label) && (gold.getComponent(Label)!.string = `金币: ${res[ResourceType.GOLD]}`);
        wood?.getComponent(Label) && (wood.getComponent(Label)!.string = `木材: ${res[ResourceType.WOOD]}`);
        stone?.getComponent(Label) && (stone.getComponent(Label)!.string = `石材: ${res[ResourceType.STONE]}`);
        soldiers?.getComponent(Label) && (soldiers.getComponent(Label)!.string = `士兵: ${SoldierManager.getTotalSoldierCount()}`);
    }

    updateOpponentInfo(data: any) {
        const status = this.node.getChildByName('opponentStatus');
        const gold = this.node.getChildByName('oppGold');
        const wood = this.node.getChildByName('oppWood');
        const stone = this.node.getChildByName('oppStone');
        const soldiers = this.node.getChildByName('oppSoldiers');

        if (data) {
            status?.getComponent(Label) && (status.getComponent(Label)!.string = `对手: ${data.name || '未知'}`);
            gold?.getComponent(Label) && (gold.getComponent(Label)!.string = `金币: ${data.gold || '?'}`);
            wood?.getComponent(Label) && (wood.getComponent(Label)!.string = `木材: ${data.wood || '?'}`);
            stone?.getComponent(Label) && (stone.getComponent(Label)!.string = `石材: ${data.stone || '?'}`);
            soldiers?.getComponent(Label) && (soldiers.getComponent(Label)!.string = `士兵: ${data.soldiers || '?'}`);
        } else {
            status?.getComponent(Label) && (status.getComponent(Label)!.string = '等待对手连接...');
            gold?.getComponent(Label) && (gold.getComponent(Label)!.string = '金币: ?');
            wood?.getComponent(Label) && (wood.getComponent(Label)!.string = '木材: ?');
            stone?.getComponent(Label) && (stone.getComponent(Label)!.string = '石材: ?');
            soldiers?.getComponent(Label) && (soldiers.getComponent(Label)!.string = '士兵: ?');
        }
    }

    showMessage(msg: string) {
        console.log(msg);
        const label = this.node.getChildByName('message')?.getComponent(Label);
        if (label) {
            label.string = msg;
        }
    }
}
