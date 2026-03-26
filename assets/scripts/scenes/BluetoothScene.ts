/**
 * 蓝牙对战场景
 * 支持两台设备通过蓝牙连接对战
 */

import { _decorator, Component, Node, Label, Button, EditBox, Color, UITransform } from 'cc';
import { BluetoothManager } from '../network/BluetoothManager';
import { BluetoothBattleSync, BattleState } from '../network/BluetoothBattleSync';
import { BluetoothState } from '../network/BluetoothConfig';
import { TimerManager } from '../core/TimerManager';
import { EventManager, GameEvent } from '../core/EventManager';
import { ResourceManager } from '../managers/ResourceManager';
import { BuildingManager } from '../managers/BuildingManager';
import { SoldierManager } from '../managers/SoldierManager';
import { ResourceType, BuildingType, SoldierType, BUILDING_DATA, SOLDIER_DATA } from '../config/GameConfig';

const { ccclass } = _decorator;

@ccclass('BluetoothScene')
export class BluetoothScene extends Component {
    // 对手数据
    private opponentResources: any = {};
    private opponentSoldiers: number = 0;

    start() {
        console.log('=== 蓝牙对战模式 ===');
        this.checkBluetoothSupport();
        this.initBattleSync();
        this.createUI();
    }

    update(dt: number) {
        TimerManager.update(dt);
    }

    checkBluetoothSupport() {
        if (!BluetoothManager.isAvailable()) {
            console.warn('蓝牙不可用');
        }
    }

    initBattleSync() {
        BluetoothBattleSync.init({
            onStateChange: this.onBattleStateChange.bind(this),
            onOpponentUpdate: this.onOpponentUpdate.bind(this),
            onAttackReceived: this.onAttackReceived.bind(this),
        });

        EventManager.on(GameEvent.RESOURCE_CHANGED, () => this.updateMyInfo());
        EventManager.on(GameEvent.BUILDING_COMPLETE, () => {
            this.updateMyInfo();
            BluetoothBattleSync.syncResources();
        });
        EventManager.on(GameEvent.SOLDIER_TRAIN_COMPLETE, () => {
            this.updateMyInfo();
            BluetoothBattleSync.syncSoldiers();
        });
    }

    createUI() {
        // 标题
        this.createLabel('【蓝牙对战】', 0, 280, 28, Color.WHITE);

        // 运行环境
        const env = BluetoothManager.getEnvironment();
        const envText = env === 'wechat' ? '微信小程序' : (env === 'web' ? 'Web浏览器' : '不支持');
        this.createLabel(`运行环境: ${envText}`, 0, 250, 16, Color.CYAN, 'envStatus');

        // 蓝牙状态
        this.createLabel('蓝牙状态: 检测中...', 0, 220, 18, Color.CYAN, 'btStatus');

        // ===== 连接区域 =====
        this.createLabel('--- 蓝牙连接 ---', 0, 185, 18, Color.YELLOW);

        // 玩家名称
        this.createLabel('玩家名称:', -200, 155, 16, Color.WHITE);
        this.createEditBox('玩家' + Math.floor(Math.random() * 100), 50, 155, 'playerName');

        // 等待连接（作为主机）
        this.createBtn('等待连接 (主机)', -120, 120, () => this.waitConnection());

        // 扫描并连接（作为客户端）
        this.createBtn('扫描连接 (客户端)', 120, 120, () => this.scanConnect());

        // 断开连接
        this.createBtn('断开连接', 0, 80, () => this.disconnect());

        // ===== 我的基地 =====
        this.createLabel('【我的基地】', -300, 25, 22, Color.GREEN);

        // 资源
        this.createLabel('金币: 1000', -400, -5, 16, new Color(255, 215, 0), 'myGold');
        this.createLabel('木材: 500', -280, -5, 16, new Color(139, 90, 43), 'myWood');
        this.createLabel('石材: 300', -160, -5, 16, new Color(128, 128, 128), 'myStone');

        // 建筑按钮
        this.createBtn('兵营', -400, -45, () => this.build(BuildingType.BARRACKS));
        this.createBtn('伐木场', -300, -45, () => this.build(BuildingType.LUMBER_MILL));
        this.createBtn('采石场', -200, -45, () => this.build(BuildingType.QUARRY));

        // 士兵按钮
        this.createBtn('步兵', -400, -85, () => this.train(SoldierType.INFANTRY));
        this.createBtn('弓箭手', -300, -85, () => this.train(SoldierType.ARCHER));
        this.createBtn('骑兵', -200, -85, () => this.train(SoldierType.CAVALRY));

        this.createLabel('士兵: 0', -300, -125, 18, Color.WHITE, 'mySoldiers');

        // ===== 对手信息 =====
        this.createLabel('【对手基地】', 300, 25, 22, Color.RED);

        this.createLabel('等待连接...', 300, -5, 16, new Color(150, 150, 150), 'oppStatus');

        this.createLabel('金币: ?', 200, -45, 16, new Color(255, 215, 0), 'oppGold');
        this.createLabel('木材: ?', 300, -45, 16, new Color(139, 90, 43), 'oppWood');
        this.createLabel('石材: ?', 400, -45, 16, new Color(128, 128, 128), 'oppStone');

        this.createLabel('士兵: ?', 300, -85, 18, Color.WHITE, 'oppSoldiers');

        // ===== 攻击区域 =====
        this.createLabel('--- 对战 ---', 0, -155, 18, Color.RED);

        this.createBtn('同步状态', -100, -195, () => this.syncStatus());
        this.createBtn('攻击对手!', 100, -195, () => this.attackOpponent());

        // 消息区
        this.createLabel('', 0, -255, 16, Color.YELLOW, 'message');
        this.createLabel('', 0, -285, 14, new Color(150, 150, 150), 'chatMsg');

        // 更新UI
        this.updateBluetoothStatus();
        this.updateMyInfo();
    }

    // ========== 蓝牙操作 ==========

    async waitConnection() {
        const nameInput = this.node.getChildByName('playerName');
        const name = nameInput?.getComponent(EditBox)?.string || '玩家';

        BluetoothManager.setDeviceName(name);
        BluetoothBattleSync.startWaiting();

        const result = await BluetoothManager.startAdvertising();
        this.showMessage(result.message);

        if (result.success) {
            this.updateBluetoothStatus('等待连接...', Color.YELLOW);
        }
    }

    async scanConnect() {
        this.updateBluetoothStatus('扫描中...', Color.CYAN);

        const result = await BluetoothManager.scanAndConnect();

        if (result.success) {
            this.showMessage(`已连接: ${result.device?.name}`);
            this.updateBluetoothStatus('已连接', Color.GREEN);
            BluetoothBattleSync.onConnected(result.device?.name || '对手');
            BluetoothBattleSync.startBattle();
        } else {
            this.showMessage(result.message);
            this.updateBluetoothStatus('连接失败', Color.RED);
        }
    }

    disconnect() {
        BluetoothManager.disconnect();
        BluetoothBattleSync.reset();
        this.opponentResources = {};
        this.opponentSoldiers = 0;
        this.showMessage('已断开连接');
        this.updateBluetoothStatus('已断开', Color.YELLOW);
        this.updateOpponentInfo(null);
    }

    // ========== 游戏操作 ==========

    build(type: BuildingType) {
        const result = BuildingManager.startBuilding(type);
        this.showMessage(result.message);
    }

    train(type: SoldierType) {
        const result = SoldierManager.startTraining(type, 1);
        this.showMessage(result.message);
    }

    async syncStatus() {
        if (BluetoothManager.getState() !== BluetoothState.CONNECTED) {
            this.showMessage('请先连接对手');
            return;
        }

        await BluetoothBattleSync.syncResources();
        await BluetoothBattleSync.syncSoldiers();
        this.showMessage('状态已同步');
    }

    async attackOpponent() {
        if (BluetoothManager.getState() !== BluetoothState.CONNECTED) {
            this.showMessage('请先连接对手');
            return;
        }

        const soldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');

        if (soldiers.length === 0) {
            this.showMessage('没有可用士兵');
            return;
        }

        await BluetoothBattleSync.attackOpponent();
        this.showMessage(`派出 ${soldiers.length} 名士兵攻击！`);
    }

    // ========== 回调 ==========

    onBattleStateChange(state: BattleState) {
        console.log('对战状态:', state);

        switch (state) {
            case BattleState.WAITING:
                this.updateBluetoothStatus('等待连接...', Color.YELLOW);
                break;
            case BattleState.CONNECTED:
                this.updateBluetoothStatus('已连接', Color.GREEN);
                break;
            case BattleState.PLAYING:
                this.updateBluetoothStatus('对战进行中', Color.GREEN);
                break;
            case BattleState.ENDED:
                this.updateBluetoothStatus('对战结束', Color.RED);
                break;
        }
    }

    onOpponentUpdate(data: any) {
        console.log('对手数据更新:', data);

        switch (data.type) {
            case 'resources':
                this.opponentResources = data.data;
                break;
            case 'soldiers':
                this.opponentSoldiers = data.data.total;
                break;
            case 'chat':
                this.showChat(data.data.message);
                break;
        }

        this.updateOpponentInfo({
            resources: this.opponentResources,
            soldiers: this.opponentSoldiers
        });
    }

    onAttackReceived(data: any) {
        console.log('受到攻击:', data);
        this.showMessage(`受到 ${data.soldiers.length} 名士兵攻击！`);

        if (data.result) {
            if (data.result.attackerWin) {
                this.showMessage('防御失败！损失惨重');
            } else {
                this.showMessage('防御成功！');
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
        trans.setContentSize(90, 28);

        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = 14;
        label.lineHeight = 18;
        label.color = Color.WHITE;

        const btn = node.addComponent(Button);
        btn.transition = Button.Transition.COLOR;
        btn.normalColor = new Color(70, 70, 70);
        btn.pressedColor = new Color(50, 50, 50);
        btn.hoverColor = new Color(90, 90, 90);

        node.on(Button.EventType.CLICK, cb, this);
        return node;
    }

    createEditBox(placeholder: string, x: number, y: number, key: string) {
        const node = new Node(key);
        node.parent = this.node;
        node.setPosition(x, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(150, 28);

        const editBox = node.addComponent(EditBox);
        editBox.string = placeholder;
        editBox.placeholder = placeholder;
        editBox.fontSize = 14;

        return node;
    }

    updateBluetoothStatus(text?: string, color?: Color) {
        const label = this.node.getChildByName('btStatus')?.getComponent(Label);
        if (label) {
            if (text) {
                label.string = `蓝牙: ${text}`;
                if (color) label.color = color;
            } else {
                const available = BluetoothManager.isAvailable();
                label.string = available ? '蓝牙: 可用' : '蓝牙: 不可用';
                label.color = available ? Color.GREEN : Color.RED;
            }
        }
    }

    updateMyInfo() {
        const res = ResourceManager.getAllResources();

        const gold = this.node.getChildByName('myGold');
        const wood = this.node.getChildByName('myWood');
        const stone = this.node.getChildByName('myStone');
        const soldiers = this.node.getChildByName('mySoldiers');

        if (gold) gold.getComponent(Label)!.string = `金币: ${res[ResourceType.GOLD]}`;
        if (wood) wood.getComponent(Label)!.string = `木材: ${res[ResourceType.WOOD]}`;
        if (stone) stone.getComponent(Label)!.string = `石材: ${res[ResourceType.STONE]}`;
        if (soldiers) soldiers.getComponent(Label)!.string = `士兵: ${SoldierManager.getTotalSoldierCount()}`;
    }

    updateOpponentInfo(data: any) {
        const status = this.node.getChildByName('oppStatus');
        const gold = this.node.getChildByName('oppGold');
        const wood = this.node.getChildByName('oppWood');
        const stone = this.node.getChildByName('oppStone');
        const soldiers = this.node.getChildByName('oppSoldiers');

        if (data && data.resources) {
            if (status) status.getComponent(Label)!.string = '对手在线';
            if (gold) gold.getComponent(Label)!.string = `金币: ${data.resources.gold || '?'}`;
            if (wood) wood.getComponent(Label)!.string = `木材: ${data.resources.wood || '?'}`;
            if (stone) stone.getComponent(Label)!.string = `石材: ${data.resources.stone || '?'}`;
            if (soldiers) soldiers.getComponent(Label)!.string = `士兵: ${data.soldiers || '?'}`;
        } else {
            if (status) status.getComponent(Label)!.string = '等待连接...';
            if (gold) gold.getComponent(Label)!.string = '金币: ?';
            if (wood) wood.getComponent(Label)!.string = '木材: ?';
            if (stone) stone.getComponent(Label)!.string = '石材: ?';
            if (soldiers) soldiers.getComponent(Label)!.string = '士兵: ?';
        }
    }

    showMessage(msg: string) {
        console.log(msg);
        const label = this.node.getChildByName('message')?.getComponent(Label);
        if (label) {
            label.string = msg;
        }
    }

    showChat(msg: string) {
        const label = this.node.getChildByName('chatMsg')?.getComponent(Label);
        if (label) {
            label.string = `对手: ${msg}`;
        }
    }
}
