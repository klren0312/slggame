/**
 * 测试脚本 - 确认脚本是否运行
 */

import { _decorator, Component, Node, Label, Color, UITransform } from 'cc';

const { ccclass, property } = _decorator;

@ccclass('GameMain')
export class GameMain extends Component {

    start() {
        console.log('========================================');
        console.log('GameMain 脚本已启动!');
        console.log('========================================');

        // 直接创建一个测试标签
        const node = new Node('TestLabel');
        node.parent = this.node;
        node.setPosition(0, 0, 0);

        const trans = node.addComponent(UITransform);
        trans.setContentSize(400, 50);

        const label = node.addComponent(Label);
        label.string = '游戏运行成功！';
        label.fontSize = 32;
        label.color = Color.GREEN;

        console.log('标签创建完成');
    }
}
