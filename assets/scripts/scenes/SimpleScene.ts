/**
 * 主场景 - 带建造进度显示
 */

import { _decorator, Component, Node, Label, Button, Vec3, Color, UITransform } from 'cc';
import { TimerManager } from '../core/TimerManager';
import { EventManager, GameEvent } from '../core/EventManager';
import { ResourceManager } from '../managers/ResourceManager';
import { BuildingManager } from '../managers/BuildingManager';
import { SoldierManager } from '../managers/SoldierManager';
import { BattleManager } from '../managers/BattleManager';
import { ResourceType, BuildingType, SoldierType, BUILDING_DATA, SOLDIER_DATA } from '../config/GameConfig';
import { BuildingModel, BuildingStatus } from '../models/BuildingModel';

const { ccclass } = _decorator;

@ccclass('SimpleScene')
export class SimpleScene extends Component {
    private labels: Map<string, Label> = new Map();
    private buildingListNode: Node | null = null;
    private soldierListNode: Node | null = null;

    start() {
        console.log('=== SLG游戏启动 ===');
        this.initEvents();
        this.createUI();
    }

    update(dt: number) {
        TimerManager.update(dt);
        this.updateBuildingProgress();
    }

    initEvents() {
        EventManager.on(GameEvent.RESOURCE_CHANGED, () => this.updateResources());
        EventManager.on(GameEvent.BUILDING_START, () => this.updateBuildingList());
        EventManager.on(GameEvent.BUILDING_COMPLETE, () => {
            this.updateBuildingList();
            this.updateResources();
        });
        EventManager.on(GameEvent.SOLDIER_TRAIN_START, () => this.updateSoldierList());
        EventManager.on(GameEvent.SOLDIER_TRAIN_COMPLETE, () => {
            this.updateSoldierList();
            this.updateResources();
        });
        EventManager.on(GameEvent.BATTLE_END, (result: any) => {
            this.showMessage(result.victory ? '战斗胜利！获得奖励！' : '战斗失败！');
            this.updateSoldierList();
        });
    }

    createUI() {
        // ========== 顶部资源栏 ==========
        this.createLabel('【资源】', 0, 280, 20, Color.WHITE);
        this.createLabel('金币: 1000', -300, 250, 20, new Color(255, 215, 0), 'gold');
        this.createLabel('木材: 500', -100, 250, 20, new Color(139, 90, 43), 'wood');
        this.createLabel('石材: 300', 100, 250, 20, new Color(128, 128, 128), 'stone');
        this.createLabel('粮食: 200', 300, 250, 20, new Color(100, 200, 100), 'food');
        this.createLabel('士兵: 0/10', 0, 220, 18, Color.WHITE, 'population');

        // ========== 左侧：建筑面板 ==========
        this.createLabel('【建筑】', -350, 180, 24, Color.WHITE);
        this.createBtn('兵营 (200金, 10秒)', -350, 140, () => this.build(BuildingType.BARRACKS));
        this.createBtn('伐木场 (100金, 5秒)', -350, 100, () => this.build(BuildingType.LUMBER_MILL));
        this.createBtn('采石场 (100金, 5秒)', -350, 60, () => this.build(BuildingType.QUARRY));
        this.createBtn('农场 (150金, 8秒)', -350, 20, () => this.build(BuildingType.FARM));

        // 建筑列表标题
        this.createLabel('--- 建造中 ---', -350, -30, 16, Color.YELLOW);
        // 建筑列表容器
        this.buildingListNode = this.createContainer(-350, -60);

        // ========== 中间：士兵面板 ==========
        this.createLabel('【训练士兵】', 0, 180, 24, Color.WHITE);
        this.createLabel('(需先建造兵营)', 0, 155, 14, new Color(150, 150, 150));
        this.createBtn('步兵 (50金, 5秒)', 0, 120, () => this.train(SoldierType.INFANTRY));
        this.createBtn('弓箭手 (60金, 8秒)', 0, 80, () => this.train(SoldierType.ARCHER));
        this.createBtn('骑兵 (100金, 12秒)', 0, 40, () => this.train(SoldierType.CAVALRY));

        // 士兵列表标题
        this.createLabel('--- 我的士兵 ---', 0, -30, 16, Color.CYAN);
        // 士兵列表容器
        this.soldierListNode = this.createContainer(0, -60);

        // ========== 右侧：战斗面板 ==========
        this.createLabel('【出征】', 350, 180, 24, new Color(255, 100, 100));
        this.createLabel('(需先训练士兵)', 350, 155, 14, new Color(150, 150, 150));
        this.createBtn('攻打强盗', 350, 120, () => this.battle(0));
        this.createBtn('攻打流寇', 350, 80, () => this.battle(1));
        this.createBtn('攻打山贼', 350, 40, () => this.battle(2));

        // ========== 底部消息区 ==========
        this.createLabel('', 0, -250, 20, Color.YELLOW, 'message');
    }

    createContainer(x: number, y: number): Node {
        const node = new Node('Container');
        node.parent = this.node;
        node.setPosition(x, y, 0);
        return node;
    }

    createLabel(text: string, x: number, y: number, size: number, color: Color, key?: string) {
        const node = new Node('Label');
        node.parent = this.node;
        node.setPosition(x, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(200, size + 10);

        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = size;
        label.lineHeight = size + 6;
        label.color = color;

        if (key) this.labels.set(key, label);
        return label;
    }

    createBtn(text: string, x: number, y: number, cb: () => void) {
        const node = new Node('Btn');
        node.parent = this.node;
        node.setPosition(x, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(180, 28);

        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = 16;
        label.lineHeight = 20;
        label.color = Color.WHITE;

        const btn = node.addComponent(Button);
        btn.transition = Button.Transition.COLOR;
        btn.normalColor = new Color(100, 100, 100);
        btn.pressedColor = new Color(80, 80, 80);
        btn.hoverColor = new Color(120, 120, 120);

        node.on(Button.EventType.CLICK, cb, this);
        return node;
    }

    // ========== 建造列表更新 ==========
    updateBuildingList() {
        if (!this.buildingListNode) return;

        // 清空旧列表
        this.buildingListNode.removeAllChildren();

        const buildings = BuildingManager.getAllBuildings();
        let yOffset = 0;

        buildings.forEach((b: BuildingModel) => {
            const isBuilding = b.status === BuildingStatus.BUILDING;
            const statusText = isBuilding ? '建造中' : '已完成';
            const color = isBuilding ? Color.YELLOW : Color.GREEN;

            const text = `${BUILDING_DATA[b.type].name} - ${statusText}`;
            this.createListItem(this.buildingListNode!, text, yOffset, color, isBuilding ? b : null);
            yOffset -= 25;
        });

        if (buildings.length === 0) {
            this.createListItem(this.buildingListNode, '暂无建筑', 0, new Color(100, 100, 100), null);
        }
    }

    updateBuildingProgress() {
        if (!this.buildingListNode) return;

        const buildings = BuildingManager.getAllBuildings();
        const children = this.buildingListNode.children;

        buildings.forEach((b: BuildingModel, index: number) => {
            if (b.status === BuildingStatus.BUILDING && children[index]) {
                const label = children[index].getComponent(Label);
                if (label) {
                    const progress = Math.floor(b.progress * 100);
                    label.string = `${BUILDING_DATA[b.type].name} - 建造中 ${progress}%`;
                }
            }
        });
    }

    // ========== 士兵列表更新 ==========
    updateSoldierList() {
        if (!this.soldierListNode) return;

        this.soldierListNode.removeAllChildren();

        const soldiers = SoldierManager.getAllSoldiers();
        const soldierCounts: Map<SoldierType, number> = new Map();

        soldiers.forEach(s => {
            const count = soldierCounts.get(s.type) || 0;
            soldierCounts.set(s.type, count + 1);
        });

        let yOffset = 0;
        soldierCounts.forEach((count, type) => {
            const text = `${SOLDIER_DATA[type].name} x ${count}`;
            this.createListItem(this.soldierListNode!, text, yOffset, Color.WHITE, null);
            yOffset -= 25;
        });

        if (soldiers.length === 0) {
            this.createListItem(this.soldierListNode, '暂无士兵', 0, new Color(100, 100, 100), null);
        }

        // 更新人口显示
        const popLabel = this.labels.get('population');
        if (popLabel) {
            popLabel.string = `士兵: ${SoldierManager.getTotalSoldierCount()}/10`;
        }
    }

    createListItem(parent: Node, text: string, y: number, color: Color, building: BuildingModel | null) {
        const node = new Node('Item');
        node.parent = parent;
        node.setPosition(0, y, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(200, 22);

        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = 14;
        label.lineHeight = 18;
        label.color = color;

        return node;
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

    battle(diff: number) {
        const result = BattleManager.startBattle(diff);
        this.showMessage(result.message);
    }

    updateResources() {
        const res = ResourceManager.getAllResources();
        const gold = this.labels.get('gold');
        const wood = this.labels.get('wood');
        const stone = this.labels.get('stone');
        const food = this.labels.get('food');

        if (gold) gold.string = `金币: ${res[ResourceType.GOLD] || 0}`;
        if (wood) wood.string = `木材: ${res[ResourceType.WOOD] || 0}`;
        if (stone) stone.string = `石材: ${res[ResourceType.STONE] || 0}`;
        if (food) food.string = `粮食: ${res[ResourceType.FOOD] || 0}`;
    }

    showMessage(msg: string) {
        console.log(msg);
        const label = this.labels.get('message');
        if (label) {
            label.string = msg;
            this.scheduleOnce(() => {
                if (label) label.string = '';
            }, 2);
        }
    }
}
