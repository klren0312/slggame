/**
 * 微信小程序 mDNS 对战场景
 * 支持局域网设备发现和配对对战
 */

import { _decorator, Component, Node, Label, Button, EditBox, Color, UITransform } from 'cc';
import { WeChatAdapterManager } from '../network/WeChatAdapterManager';
import { WeChatBattleSync, WeChatBattleState } from '../network/WeChatBattleSync';
import { WeChatConnectionState, WeChatDeviceInfo } from '../network/WeChatConfig';
import { TimerManager } from '../core/TimerManager';
import { EventManager, GameEvent } from '../core/EventManager';
import { ResourceManager } from '../managers/ResourceManager';
import { BuildingManager } from '../managers/BuildingManager';
import { SoldierManager } from '../managers/SoldierManager';
import { ResourceType, BuildingType, SoldierType } from '../config/GameConfig';

const { ccclass } = _decorator;

@ccclass('WeChatScene')
export class WeChatScene extends Component {
    // 发现的设备列表
    private devices: WeChatDeviceInfo[] = [];

    // 对手数据
    private opponentResources: any = {};
    private opponentSoldiers: number = 0;

    // UI节点
    private deviceListNode: Node | null = null;

    start() {
        console.log('=== 微信小程序 mDNS 对战 ===');
        this.checkEnvironment();
        this.initBattleSync();
        this.createUI();
    }

    update(dt: number) {
        TimerManager.update(dt);
    }

    checkEnvironment() {
        const isWeChat = WeChatAdapterManager.isInWeChat();
        if (isWeChat) {
            console.log('运行在微信小程序环境');
        } else {
            console.log('模拟模式：非微信环境');
        }
    }

    initBattleSync() {
        WeChatBattleSync.init({
            onStateChange: this.onBattleStateChange.bind(this),
            onDeviceFound: this.onDeviceFound.bind(this),
            onOpponentUpdate: this.onOpponentUpdate.bind(this),
            onAttackReceived: this.onAttackReceived.bind(this),
        });

        EventManager.on(GameEvent.RESOURCE_CHANGED, () => this.updateMyInfo());
        EventManager.on(GameEvent.SOLDIER_TRAIN_COMPLETE, () => this.updateMyInfo());
    }

    createUI() {
        // 标题
        this.createLabel('【微信小程序 mDNS对战】', 0, 280, 26, Color.WHITE);

        // 环境状态
        const envText = WeChatAdapterManager.isInWeChat() ?
            '运行环境: 微信小程序' : '运行环境: 模拟模式';
        this.createLabel(envText, 0, 250, 16, Color.CYAN, 'envStatus');

        // ===== 连接区域 =====
        this.createLabel('--- 局域网配对 ---', 0, 210, 18, Color.YELLOW);

        // 玩家名称
        this.createLabel('玩家名称:', -200, 180, 14, Color.WHITE);
        this.createEditBox('玩家' + Math.floor(Math.random() * 100), 50, 180, 'playerName');

        // 创建房间（主机）
        this.createBtn('创建房间', -120, 145, () => this.createRoom());

        // 搜索房间（客户端）
        this.createBtn('搜索房间', 120, 145, () => this.searchRooms());

        // 连接状态
        this.createLabel('状态: 离线', 0, 110, 16, Color.GRAY, 'connStatus');

        // ===== 房间列表 =====
        this.createLabel('--- 发现的房间 ---', 0, 75, 16, Color.CYAN);
        this.createLabel('点击搜索房间', 0, 50, 14, new Color(150, 150, 150), 'deviceList');

        // 刷新按钮
        this.createBtn('刷新列表', 0, 20, () => this.refreshDevices());

        // ===== 我的基地 =====
        this.createLabel('【我的基地】', -300, -30, 20, Color.GREEN);

        this.createLabel('金币: 1000', -400, -60, 14, new Color(255, 215, 0), 'myGold');
        this.createLabel('木材: 500', -280, -60, 14, new Color(139, 90, 43), 'myWood');
        this.createLabel('石材: 300', -160, -60, 14, new Color(128, 128, 128), 'myStone');

        this.createBtn('兵营', -400, -95, () => this.build(BuildingType.BARRACKS));
        this.createBtn('伐木场', -300, -95, () => this.build(BuildingType.LUMBER_MILL));
        this.createBtn('采石场', -200, -95, () => this.build(BuildingType.QUARRY));

        this.createBtn('步兵', -400, -130, () => this.train(SoldierType.INFANTRY));
        this.createBtn('弓箭手', -300, -130, () => this.train(SoldierType.ARCHER));
        this.createBtn('骑兵', -200, -130, () => this.train(SoldierType.CAVALRY));

        this.createLabel('士兵: 0', -300, -165, 16, Color.WHITE, 'mySoldiers');

        // ===== 对手信息 =====
        this.createLabel('【对手基地】', 300, -30, 20, Color.RED);

        this.createLabel('等待连接...', 300, -60, 14, new Color(150, 150, 150), 'oppStatus');

        this.createLabel('金币: ?', 200, -95, 14, new Color(255, 215, 0), 'oppGold');
        this.createLabel('木材: ?', 300, -95, 14, new Color(139, 90, 43), 'oppWood');
        this.createLabel('士兵: ?', 300, -130, 16, Color.WHITE, 'oppSoldiers');

        // ===== 对战操作 =====
        this.createLabel('--- 对战操作 ---', 0, -180, 16, Color.RED);

        this.createBtn('同步状态', -100, -215, () => this.syncStatus());
        this.createBtn('攻击对手', 100, -215, () => this.attackOpponent());

        // 断开连接
        this.createBtn('断开连接', 0, -250, () => this.disconnect());

        // 消息区
        this.createLabel('', 0, -290, 14, Color.YELLOW, 'message');

        // 更新UI
        this.updateMyInfo();
    }

    // ==================== 房间操作 ====================

    async createRoom() {
        const nameInput = this.node.getChildByName('playerName');
        const name = nameInput?.getComponent(EditBox)?.string || '玩家';

        WeChatAdapterManager.init(name);

        const result = await WeChatBattleSync.startAdvertising();

        this.showMessage(result.message);
        this.updateConnStatus('等待玩家加入...', Color.YELLOW);
    }

    async searchRooms() {
        const nameInput = this.node.getChildByName('playerName');
        const name = nameInput?.getComponent(EditBox)?.string || '玩家';

        WeChatAdapterManager.init(name);

        this.showMessage('正在搜索附近房间...');
        this.updateConnStatus('搜索中...', Color.CYAN);

        const result = await WeChatBattleSync.startDiscovery();

        if (result.success) {
            this.showMessage('正在搜索附近玩家...');
        } else {
            this.showMessage(result.message);
            this.updateConnStatus('搜索失败', Color.RED);
        }
    }

    refreshDevices() {
        this.devices = WeChatBattleSync.getDevices();
        this.updateDeviceList();
    }

    async connectDevice(device: WeChatDeviceInfo) {
        this.showMessage(`正在连接 ${device.name}...`);
        this.updateConnStatus('连接中...', Color.CYAN);

        const result = await WeChatBattleSync.connect(device);

        if (result.success) {
            this.showMessage(result.message);
            this.updateConnStatus('已连接', Color.GREEN);
            WeChatBattleSync.startBattle();
        } else {
            this.showMessage(result.message);
            this.updateConnStatus('连接失败', Color.RED);
        }
    }

    disconnect() {
        WeChatBattleSync.disconnect();
        this.showMessage('已断开连接');
        this.updateConnStatus('离线', Color.GRAY);
        this.updateOpponentInfo(null);
    }

    // ==================== 游戏操作 ====================

    build(type: BuildingType) {
        const result = BuildingManager.startBuilding(type);
        this.showMessage(result.message);
    }

    train(type: SoldierType) {
        const result = SoldierManager.startTraining(type, 1);
        this.showMessage(result.message);
    }

    syncStatus() {
        const state = WeChatBattleSync.getState();
        if (state !== WeChatBattleState.PLAYING) {
            this.showMessage('请先连接对手');
            return;
        }

        WeChatBattleSync.syncResources();
        WeChatBattleSync.syncSoldiers();
        this.showMessage('状态已同步');
    }

    attackOpponent() {
        const state = WeChatBattleSync.getState();
        if (state !== WeChatBattleState.PLAYING) {
            this.showMessage('请先连接对手');
            return;
        }

        const soldiers = SoldierManager.getAllSoldiers()
            .filter(s => s.status === 'idle');

        if (soldiers.length === 0) {
            this.showMessage('没有可用士兵');
            return;
        }

        WeChatBattleSync.attackOpponent();
        this.showMessage(`派出 ${soldiers.length} 名士兵攻击！`);
    }

    // ==================== 回调 ====================

    onBattleStateChange(state: WeChatBattleState) {
        console.log('对战状态:', state);

        switch (state) {
            case WeChatBattleState.DISCOVERING:
                this.updateConnStatus('搜索中...', Color.CYAN);
                break;
            case WeChatBattleState.WAITING:
                this.updateConnStatus('等待玩家...', Color.YELLOW);
                break;
            case WeChatBattleState.CONNECTED:
                this.updateConnStatus('已连接', Color.GREEN);
                break;
            case WeChatBattleState.PLAYING:
                this.updateConnStatus('对战进行中', Color.GREEN);
                break;
            case WeChatBattleState.ENDED:
                this.updateConnStatus('对战结束', Color.RED);
                break;
        }
    }

    onDeviceFound(devices: any[]) {
        this.devices = devices;
        this.updateDeviceList();
        this.showMessage(`发现 ${devices.length} 个房间`);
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

    // ==================== UI辅助 ====================

    createLabel(text: string, x: number, y: number, size: number, color: Color, key?: string): Label {
        const node = new Node(key || 'Label');
        node.parent = this.node;
        node.setPosition(x, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(200, size + 8);

        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = size;
        label.lineHeight = size + 4;
        label.color = color;

        return label;
    }

    createBtn(text: string, x: number, y: number, cb: () => void) {
        const node = new Node('Btn');
        node.parent = this.node;
        node.setPosition(x, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(80, 26);

        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = 13;
        label.lineHeight = 16;
        label.color = Color.WHITE;

        const btn = node.addComponent(Button);
        btn.transition = Button.Transition.COLOR;
        btn.normalColor = new Color(60, 60, 60);
        btn.pressedColor = new Color(40, 40, 40);
        btn.hoverColor = new Color(80, 80, 80);

        node.on(Button.EventType.CLICK, cb, this);
        return node;
    }

    createEditBox(placeholder: string, x: number, y: number, key: string) {
        const node = new Node(key);
        node.parent = this.node;
        node.setPosition(x, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(140, 26);

        const editBox = node.addComponent(EditBox);
        editBox.string = placeholder;
        editBox.placeholder = placeholder;
        editBox.fontSize = 13;

        return node;
    }

    updateConnStatus(text: string, color: Color) {
        const label = this.node.getChildByName('connStatus')?.getComponent(Label);
        if (label) {
            label.string = `状态: ${text}`;
            label.color = color;
        }
    }

    updateDeviceList() {
        const label = this.node.getChildByName('deviceList')?.getComponent(Label);
        if (!label) return;

        if (this.devices.length === 0) {
            label.string = '未发现房间，点击搜索';
            label.color = new Color(150, 150, 150);
        } else {
            const names = this.devices.map(d => d.name).join('\n');
            label.string = `发现 ${this.devices.length} 个房间:\n${names}`;
            label.color = Color.WHITE;

            // 自动连接第一个设备（模拟）
            if (WeChatAdapterManager.isInWeChat() === false) {
                // 模拟模式下自动连接
                this.scheduleOnce(() => {
                    if (this.devices.length > 0) {
                        this.connectDevice(this.devices[0]);
                    }
                }, 1);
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
        const soldiers = this.node.getChildByName('oppSoldiers');

        if (data && data.resources) {
            if (status) status.getComponent(Label)!.string = '对手在线';
            if (gold) gold.getComponent(Label)!.string = `金币: ${data.resources.gold || '?'}`;
            if (wood) wood.getComponent(Label)!.string = `木材: ${data.resources.wood || '?'}`;
            if (soldiers) soldiers.getComponent(Label)!.string = `士兵: ${data.soldiers || '?'}`;
        } else {
            if (status) status.getComponent(Label)!.string = '等待连接...';
            if (gold) gold.getComponent(Label)!.string = '金币: ?';
            if (wood) wood.getComponent(Label)!.string = '木材: ?';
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
}
