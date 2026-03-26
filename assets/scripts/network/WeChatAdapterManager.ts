/**
 * 微信小程序适配器
 * 判断运行环境并提供微信API封装
 */

import { WeChatConnectionState, WeChatDeviceInfo, WeChatMessage, WeChatMessageType } from './WeChatConfig';

type MessageHandler = (msg: WeChatMessage) => void;
type StateHandler = (state: WeChatConnectionState) => void;
type DeviceHandler = (device: WeChatDeviceInfo) => void;

class WeChatAdapterManagerClass {
    // 运行环境
    private isWeChatEnv: boolean = false;

    // 连接状态
    private state: WeChatConnectionState = WeChatConnectionState.IDLE;
    private stateHandler: StateHandler | null = null;

    // 玩家信息
    private playerId: string = '';
    private playerName: string = '';

    // 对手信息
    private opponentId: string = '';
    private opponentName: string = '';

    // WebSocket 连接
    private socket: any = null;
    private socketTask: any = null;

    // 发现的设备列表
    private discoveredDevices: WeChatDeviceInfo[] = [];
    private deviceHandler: DeviceHandler | null = null;

    // 消息处理器
    private messageHandlers: Map<WeChatMessageType, MessageHandler[]> = new Map();

    // 心跳定时器
    private heartbeatTimer: any = null;

    // mDNS 广播定时器
    private broadcastTimer: any = null;

    constructor() {
        this.checkEnvironment();
    }

    /**
     * 检测运行环境
     */
    private checkEnvironment(): void {
        // 检测是否在微信小程序环境
        if (typeof window !== 'undefined' && (window as any).wx) {
            this.isWeChatEnv = true;
            console.log('[微信适配] 运行在微信小程序环境');
        } else {
            console.log('[微信适配] 非微信小程序环境，将使用模拟模式');
        }
    }

    /**
     * 是否在微信环境
     */
    isInWeChat(): boolean {
        return this.isWeChatEnv;
    }

    /**
     * 初始化
     */
    init(name: string): void {
        this.playerId = 'wx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
        this.playerName = name;
        console.log(`[微信适配] 初始化玩家: ${name}`);
    }

    /**
     * 设置状态回调
     */
    onStateChange(handler: StateHandler): void {
        this.stateHandler = handler;
    }

    /**
     * 设置设备发现回调
     */
    onDeviceFound(handler: DeviceHandler): void {
        this.deviceHandler = handler;
    }

    // ==================== mDNS 服务发现 ====================

    /**
     * 开始发现局域网服务
     */
    startDiscovery(): Promise<{ success: boolean; message: string }> {
        return new Promise((resolve) => {
            if (!this.isWeChatEnv) {
                // 模拟模式
                this.setState(WeChatConnectionState.DISCOVERING);
                this.simulateDiscovery();
                resolve({ success: true, message: '模拟模式：开始发现服务' });
                return;
            }

            const wx = (window as any).wx;

            // 开始搜索 mDNS 服务
            wx.startLocalServiceDiscovery({
                serviceType: '_slggame._tcp',
                success: () => {
                    console.log('[微信适配] 开始搜索服务');
                    this.setState(WeChatConnectionState.DISCOVERING);
                    resolve({ success: true, message: '开始搜索附近玩家' });

                    // 监听服务发现
                    wx.onLocalServiceFound((res: any) => {
                        console.log('[微信适配] 发现服务:', res);
                        const device: WeChatDeviceInfo = {
                            name: res.serviceName || '未知设备',
                            ip: res.ip || '',
                            port: res.port || 9527,
                            serviceType: res.serviceType,
                        };
                        this.onDeviceDiscovered(device);
                    });

                    wx.onLocalServiceLost((res: any) => {
                        console.log('[微信适配] 服务丢失:', res);
                    });
                },
                fail: (err: any) => {
                    console.error('[微信适配] 启动发现失败:', err);
                    resolve({ success: false, message: '启动发现失败' });
                }
            });
        });
    }

    /**
     * 停止发现服务
     */
    stopDiscovery(): void {
        if (!this.isWeChatEnv) {
            this.setState(WeChatConnectionState.IDLE);
            return;
        }

        const wx = (window as any).wx;
        wx.stopLocalServiceDiscovery({
            success: () => {
                console.log('[微信适配] 停止搜索');
                this.setState(WeChatConnectionState.IDLE);
            }
        });
    }

    /**
     * 发现设备回调
     */
    private onDeviceDiscovered(device: WeChatDeviceInfo): void {
        // 避免重复添加
        const exists = this.discoveredDevices.find(d => d.ip === device.ip);
        if (!exists) {
            this.discoveredDevices.push(device);
            if (this.deviceHandler) {
                this.deviceHandler(device);
            }
        }
    }

    /**
     * 获取发现的设备列表
     */
    getDiscoveredDevices(): WeChatDeviceInfo[] {
        return [...this.discoveredDevices];
    }

    /**
     * 清空设备列表
     */
    clearDevices(): void {
        this.discoveredDevices = [];
    }

    // ==================== mDNS 服务广播 ====================

    /**
     * 开始广播服务（作为主机）
     */
    startAdvertising(): Promise<{ success: boolean; message: string }> {
        return new Promise((resolve) => {
            if (!this.isWeChatEnv) {
                // 模拟模式
                this.setState(WeChatConnectionState.ADVERTISING);
                resolve({ success: true, message: '模拟模式：开始广播服务' });
                return;
            }

            // 微信小程序不直接支持 mDNS 广播
            // 这里使用 UDP 广播或 WebSocket 服务端模式
            this.setState(WeChatConnectionState.ADVERTISING);
            resolve({ success: true, message: '等待其他玩家连接...' });

            // 在实际项目中，需要创建一个本地 WebSocket 服务
            // 或使用 UDP 广播来让其他设备发现
        });
    }

    /**
     * 停止广播
     */
    stopAdvertising(): void {
        this.setState(WeChatConnectionState.IDLE);
    }

    // ==================== 连接管理 ====================

    /**
     * 连接到设备
     */
    connect(device: WeChatDeviceInfo): Promise<{ success: boolean; message: string }> {
        return new Promise((resolve) => {
            this.setState(WeChatConnectionState.CONNECTING);

            if (!this.isWeChatEnv) {
                // 模拟模式
                setTimeout(() => {
                    this.setState(WeChatConnectionState.CONNECTED);
                    this.opponentName = device.name;
                    resolve({ success: true, message: `已连接到 ${device.name}` });
                }, 1000);
                return;
            }

            const wx = (window as any).wx;
            const url = `ws://${device.ip}:${device.port}`;

            // 创建 WebSocket 连接
            this.socketTask = wx.connectSocket({
                url: url,
                success: () => {
                    console.log('[微信适配] WebSocket 连接中...');
                },
                fail: (err: any) => {
                    console.error('[微信适配] 连接失败:', err);
                    this.setState(WeChatConnectionState.ERROR);
                    resolve({ success: false, message: '连接失败' });
                }
            });

            // 监听连接打开
            wx.onSocketOpen(() => {
                console.log('[微信适配] WebSocket 已连接');
                this.setState(WeChatConnectionState.CONNECTED);
                this.startHeartbeat();
                resolve({ success: true, message: '连接成功' });

                // 发送加入消息
                this.send(WeChatMessageType.JOIN, {
                    id: this.playerId,
                    name: this.playerName
                });
            });

            // 监听消息
            wx.onSocketMessage((res: any) => {
                try {
                    const msg: WeChatMessage = JSON.parse(res.data);
                    this.handleMessage(msg);
                } catch (e) {
                    console.error('[微信适配] 解析消息失败:', e);
                }
            });

            // 监听关闭
            wx.onSocketClose(() => {
                console.log('[微信适配] 连接关闭');
                this.setState(WeChatConnectionState.DISCONNECTED);
                this.stopHeartbeat();
            });

            // 监听错误
            wx.onSocketError((err: any) => {
                console.error('[微信适配] WebSocket错误:', err);
                this.setState(WeChatConnectionState.ERROR);
            });
        });
    }

    /**
     * 断开连接
     */
    disconnect(): void {
        this.stopHeartbeat();

        if (this.isWeChatEnv) {
            const wx = (window as any).wx;
            if (this.socketTask) {
                wx.closeSocket();
                this.socketTask = null;
            }
        }

        this.setState(WeChatConnectionState.IDLE);
        this.opponentId = '';
        this.opponentName = '';
        console.log('[微信适配] 已断开连接');
    }

    // ==================== 消息收发 ====================

    /**
     * 发送消息
     */
    send(type: WeChatMessageType, data: any): boolean {
        if (this.state !== WeChatConnectionState.CONNECTED) {
            console.warn('[微信适配] 未连接，无法发送');
            return false;
        }

        const msg: WeChatMessage = {
            type,
            data,
            senderId: this.playerId,
            senderName: this.playerName,
            timestamp: Date.now()
        };

        const json = JSON.stringify(msg);

        if (this.isWeChatEnv) {
            const wx = (window as any).wx;
            wx.sendSocketMessage({
                data: json,
                success: () => {
                    console.log(`[微信适配] 发送消息: ${type}`);
                },
                fail: (err: any) => {
                    console.error('[微信适配] 发送失败:', err);
                }
            });
        } else {
            // 模拟模式：直接触发本地处理
            console.log(`[微信适配-模拟] 发送消息: ${type}`);
            this.handleMessage(msg);
        }

        return true;
    }

    /**
     * 处理收到的消息
     */
    private handleMessage(msg: WeChatMessage): void {
        console.log(`[微信适配] 收到消息: ${msg.type}`);

        // 更新对手信息
        if (msg.senderId && msg.senderId !== this.playerId) {
            this.opponentId = msg.senderId;
            this.opponentName = msg.senderName || '';
        }

        // 调用注册的处理器
        const handlers = this.messageHandlers.get(msg.type);
        if (handlers) {
            handlers.forEach(h => h(msg));
        }

        // 处理特殊消息
        switch (msg.type) {
            case WeChatMessageType.JOIN:
                console.log(`[微信适配] 对手加入: ${msg.senderName}`);
                break;
            case WeChatMessageType.PING:
                this.send(WeChatMessageType.PONG, { time: Date.now() });
                break;
        }
    }

    /**
     * 注册消息处理器
     */
    on(type: WeChatMessageType, handler: MessageHandler): void {
        if (!this.messageHandlers.has(type)) {
            this.messageHandlers.set(type, []);
        }
        this.messageHandlers.get(type)!.push(handler);
    }

    /**
     * 移除消息处理器
     */
    off(type: WeChatMessageType, handler: MessageHandler): void {
        const handlers = this.messageHandlers.get(type);
        if (handlers) {
            const index = handlers.indexOf(handler);
            if (index > -1) {
                handlers.splice(index, 1);
            }
        }
    }

    // ==================== 心跳 ====================

    /**
     * 开始心跳
     */
    private startHeartbeat(): void {
        this.heartbeatTimer = setInterval(() => {
            this.send(WeChatMessageType.PING, { time: Date.now() });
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

    // ==================== 模拟模式 ====================

    /**
     * 模拟发现设备
     */
    private simulateDiscovery(): void {
        setTimeout(() => {
            const mockDevice: WeChatDeviceInfo = {
                name: '模拟玩家_' + Math.floor(Math.random() * 100),
                ip: '192.168.1.100',
                port: 9527,
            };
            this.onDeviceDiscovered(mockDevice);
        }, 2000);
    }

    // ==================== 状态管理 ====================

    /**
     * 设置状态
     */
    private setState(state: WeChatConnectionState): void {
        this.state = state;
        if (this.stateHandler) {
            this.stateHandler(state);
        }
    }

    /**
     * 获取状态
     */
    getState(): WeChatConnectionState {
        return this.state;
    }

    /**
     * 获取连接信息
     */
    getConnectionInfo(): {
        isConnected: boolean;
        playerId: string;
        playerName: string;
        opponentId: string;
        opponentName: string;
    } {
        return {
            isConnected: this.state === WeChatConnectionState.CONNECTED,
            playerId: this.playerId,
            playerName: this.playerName,
            opponentId: this.opponentId,
            opponentName: this.opponentName,
        };
    }
}

export const WeChatAdapterManager = new WeChatAdapterManagerClass();
