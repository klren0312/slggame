/**
 * 网络管理器 - 局域网对战
 * 支持 WebSocket 通信
 */

import { MessageType, PlayerInfo, NetworkMessage, RoomInfo } from './NetworkConfig';

type MessageHandler = (msg: NetworkMessage) => void;

class NetworkManagerClass {
    private socket: WebSocket | null = null;
    private playerId: string = '';
    private playerName: string = '';
    private isHost: boolean = false;
    private isConnected: boolean = false;

    // 对方玩家信息
    private opponentId: string = '';
    private opponentName: string = '';

    // 消息处理器
    private handlers: Map<MessageType, MessageHandler[]> = new Map();

    // 心跳
    private heartbeatTimer: any = null;

    // 服务器地址（局域网）
    private serverUrl: string = '';

    /**
     * 初始化玩家信息
     */
    init(name: string): void {
        this.playerId = 'player_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
        this.playerName = name;
        console.log(`[网络] 玩家初始化: ${name} (${this.playerId})`);
    }

    /**
     * 获取本机IP（用于显示给对方连接）
     */
    async getLocalIP(): Promise<string> {
        // 返回一个占位符，实际使用时需要用户手动输入
        return '本机IP（请在命令行运行 ipconfig 查看）';
    }

    /**
     * 创建房间（作为主机）
     * 注意：浏览器环境无法直接创建WebSocket服务器
     * 这里模拟P2P连接
     */
    createRoom(): { success: boolean; roomId: string; message: string } {
        if (this.isConnected) {
            return { success: false, roomId: '', message: '已连接' };
        }

        this.isHost = true;
        const roomId = 'room_' + Date.now();

        console.log(`[网络] 创建房间: ${roomId}`);
        console.log('[网络] 等待其他玩家连接...');

        // 在实际项目中，这里需要连接到信令服务器
        // 目前使用本地模拟
        this.isConnected = true;

        return {
            success: true,
            roomId,
            message: '房间创建成功，等待玩家加入'
        };
    }

    /**
     * 加入房间（作为客户端）
     */
    joinRoom(serverIp: string, port: number = 8080): Promise<{ success: boolean; message: string }> {
        return new Promise((resolve) => {
            if (this.isConnected) {
                resolve({ success: false, message: '已连接' });
                return;
            }

            this.isHost = false;
            this.serverUrl = `ws://${serverIp}:${port}`;

            console.log(`[网络] 尝试连接: ${this.serverUrl}`);

            try {
                this.socket = new WebSocket(this.serverUrl);

                this.socket.onopen = () => {
                    console.log('[网络] 连接成功');
                    this.isConnected = true;
                    this.startHeartbeat();

                    // 发送加入房间消息
                    this.send(MessageType.JOIN_ROOM, {
                        id: this.playerId,
                        name: this.playerName
                    });

                    resolve({ success: true, message: '连接成功' });
                };

                this.socket.onmessage = (event) => {
                    try {
                        const msg: NetworkMessage = JSON.parse(event.data);
                        this.handleMessage(msg);
                    } catch (e) {
                        console.error('[网络] 解析消息失败:', e);
                    }
                };

                this.socket.onerror = (error) => {
                    console.error('[网络] 连接错误:', error);
                    resolve({ success: false, message: '连接失败，请检查IP地址' });
                };

                this.socket.onclose = () => {
                    console.log('[网络] 连接关闭');
                    this.isConnected = false;
                    this.stopHeartbeat();
                };

            } catch (e) {
                resolve({ success: false, message: '连接失败: ' + e });
            }
        });
    }

    /**
     * 发送消息
     */
    send(type: MessageType, data: any): void {
        if (!this.isConnected) {
            console.warn('[网络] 未连接，无法发送消息');
            return;
        }

        const msg: NetworkMessage = {
            type,
            data,
            senderId: this.playerId,
            timestamp: Date.now()
        };

        const json = JSON.stringify(msg);

        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(json);
        } else {
            // 模拟模式：直接触发本地处理器
            console.log(`[网络-模拟] 发送消息: ${type}`);
            this.handleMessage(msg);
        }
    }

    /**
     * 接收消息处理
     */
    private handleMessage(msg: NetworkMessage): void {
        console.log(`[网络] 收到消息: ${msg.type}`);

        // 更新对手信息
        if (msg.senderId && msg.senderId !== this.playerId) {
            this.opponentId = msg.senderId;
        }

        // 调用注册的处理器
        const handlers = this.handlers.get(msg.type);
        if (handlers) {
            handlers.forEach(h => h(msg));
        }

        // 通用处理
        switch (msg.type) {
            case MessageType.JOIN_ROOM:
                this.opponentId = msg.data.id;
                this.opponentName = msg.data.name;
                console.log(`[网络] 对手加入: ${this.opponentName}`);
                break;

            case MessageType.HEARTBEAT:
                // 回应心跳
                if (this.isHost) {
                    this.send(MessageType.HEARTBEAT, { pong: true });
                }
                break;
        }
    }

    /**
     * 注册消息处理器
     */
    on(type: MessageType, handler: MessageHandler): void {
        if (!this.handlers.has(type)) {
            this.handlers.set(type, []);
        }
        this.handlers.get(type)!.push(handler);
    }

    /**
     * 移除消息处理器
     */
    off(type: MessageType, handler: MessageHandler): void {
        const handlers = this.handlers.get(type);
        if (handlers) {
            const index = handlers.indexOf(handler);
            if (index > -1) {
                handlers.splice(index, 1);
            }
        }
    }

    /**
     * 开始心跳
     */
    private startHeartbeat(): void {
        this.heartbeatTimer = setInterval(() => {
            this.send(MessageType.HEARTBEAT, { ping: true });
        }, 5000);
    }

    /**
     * 停止心跳
     */
    private stopHeartbeat(): void {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
    }

    /**
     * 断开连接
     */
    disconnect(): void {
        this.stopHeartbeat();

        if (this.socket) {
            this.socket.close();
            this.socket = null;
        }

        this.isConnected = false;
        this.isHost = false;
        console.log('[网络] 已断开连接');
    }

    /**
     * 获取状态
     */
    getStatus(): {
        isConnected: boolean;
        isHost: boolean;
        playerId: string;
        playerName: string;
        opponentId: string;
        opponentName: string;
    } {
        return {
            isConnected: this.isConnected,
            isHost: this.isHost,
            playerId: this.playerId,
            playerName: this.playerName,
            opponentId: this.opponentId,
            opponentName: this.opponentName,
        };
    }
}

export const NetworkManager = new NetworkManagerClass();
