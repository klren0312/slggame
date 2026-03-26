/**
 * 蓝牙管理器
 * 支持 Web Bluetooth API 和微信小程序蓝牙 API
 *
 * 注意：
 * 1. Web Bluetooth 需要在 HTTPS 或 localhost 环境下运行
 * 2. 需要用户主动点击按钮触发连接
 * 3. Web Bluetooth 支持 Chrome/Edge
 * 4. 微信小程序使用 wx 蓝牙 API
 */

import { BLUETOOTH_CONFIG, BluetoothState, BluetoothDeviceInfo, BluetoothMessage } from './BluetoothConfig';

type MessageHandler = (msg: BluetoothMessage) => void;
type StateHandler = (state: BluetoothState) => void;

// 微信小程序蓝牙 API 类型声明
declare const wx: {
    openBluetoothAdapter: (options: any) => void;
    closeBluetoothAdapter: (options: any) => void;
    startBluetoothDevicesDiscovery: (options: any) => void;
    stopBluetoothDevicesDiscovery: (options: any) => void;
    onBluetoothDeviceFound: (callback: (res: any) => void) => void;
    createBLEConnection: (options: any) => void;
    closeBLEConnection: (options: any) => void;
    getBLEDeviceServices: (options: any) => void;
    getBLEDeviceCharacteristics: (options: any) => void;
    notifyBLECharacteristicValueChange: (options: any) => void;
    writeBLECharacteristicValue: (options: any) => void;
    onBLEConnectionStateChange: (callback: (res: any) => void) => void;
    onBLECharacteristicValueChange: (callback: (res: any) => void) => void;
    onBluetoothAdapterStateChange: (callback: (res: any) => void) => void;
};

class BluetoothManagerClass {
    // 蓝牙设备 (Web Bluetooth)
    private device: BluetoothDevice | null = null;
    private server: BluetoothRemoteGATTServer | null = null;
    private characteristic: BluetoothRemoteGATTCharacteristic | null = null;

    // 微信蓝牙设备
    private wxDeviceId: string = '';
    private wxServiceId: string = '';
    private wxCharacteristicId: string = '';

    // 状态
    private state: BluetoothState = BluetoothState.IDLE;
    private deviceName: string = '';

    // 消息处理器
    private messageHandlers: Map<string, MessageHandler[]> = new Map();
    private stateHandler: StateHandler | null = null;

    // 接收缓冲区
    private receiveBuffer: string = '';

    // 微信发现的设备列表
    private wxDevices: BluetoothDeviceInfo[] = [];

    /**
     * 检查是否在微信小程序环境
     */
    private isWeChat(): boolean {
        return typeof wx !== 'undefined';
    }

    /**
     * 检查蓝牙是否可用
     */
    isAvailable(): boolean {
        // Web Bluetooth 或 微信蓝牙
        const webAvailable = typeof navigator !== 'undefined' && 'bluetooth' in navigator;
        const wxAvailable = this.isWeChat();
        return webAvailable || wxAvailable;
    }

    /**
     * 获取运行环境
     */
    getEnvironment(): 'web' | 'wechat' | 'none' {
        if (this.isWeChat()) return 'wechat';
        if (typeof navigator !== 'undefined' && 'bluetooth' in navigator) return 'web';
        return 'none';
    }

    /**
     * 获取当前状态
     */
    getState(): BluetoothState {
        return this.state;
    }

    /**
     * 设置状态回调
     */
    onStateChange(handler: StateHandler): void {
        this.stateHandler = handler;
    }

    /**
     * 设置设备名称（作为广播名称）
     */
    setDeviceName(name: string): void {
        this.deviceName = name;
    }

    /**
     * 扫描并连接设备
     */
    async scanAndConnect(): Promise<{ success: boolean; message: string; device?: BluetoothDeviceInfo }> {
        if (!this.isAvailable()) {
            return { success: false, message: '此设备不支持蓝牙功能' };
        }

        if (this.state === BluetoothState.CONNECTED) {
            return { success: false, message: '已连接，请先断开' };
        }

        // 微信小程序环境
        if (this.isWeChat()) {
            return this.wxScanAndConnect();
        }

        // Web Bluetooth 环境
        return this.webScanAndConnect();
    }

    /**
     * Web Bluetooth 扫描连接
     */
    private async webScanAndConnect(): Promise<{ success: boolean; message: string; device?: BluetoothDeviceInfo }> {
        try {
            this.setState(BluetoothState.SCANNING);

            // 请求蓝牙设备
            const device = await (navigator as any).bluetooth.requestDevice({
                filters: [
                    { namePrefix: BLUETOOTH_CONFIG.DEVICE_NAME_PREFIX },
                    { services: [BLUETOOTH_CONFIG.SERVICE_UUID] }
                ],
                optionalServices: [BLUETOOTH_CONFIG.SERVICE_UUID]
            });

            console.log('[蓝牙] 找到设备:', device.name);

            this.device = device;
            this.setState(BluetoothState.CONNECTING);

            // 连接GATT服务器
            const server = await device.gatt?.connect();
            if (!server) {
                throw new Error('无法连接GATT服务器');
            }

            this.server = server;
            console.log('[蓝牙] GATT服务器已连接');

            // 获取服务
            const service = await server.getPrimaryService(BLUETOOTH_CONFIG.SERVICE_UUID);
            console.log('[蓝牙] 服务已找到');

            // 获取特征值
            const characteristic = await service.getCharacteristic(BLUETOOTH_CONFIG.CHARACTERISTIC_UUID);
            this.characteristic = characteristic;
            console.log('[蓝牙] 特征值已获取');

            // 启用通知
            await characteristic.startNotifications();
            characteristic.addEventListener('characteristicvaluechanged', this.handleNotification.bind(this));

            this.setState(BluetoothState.CONNECTED);
            console.log('[蓝牙] 连接成功！');

            // 监听断开事件
            device.addEventListener('gattserverdisconnected', this.handleDisconnect.bind(this));

            return {
                success: true,
                message: `已连接到 ${device.name}`,
                device: {
                    id: device.id,
                    name: device.name || '未知设备'
                }
            };

        } catch (error: any) {
            console.error('[蓝牙] 连接失败:', error);
            this.setState(BluetoothState.ERROR);

            if (error.name === 'NotFoundError') {
                return { success: false, message: '未找到匹配的设备' };
            } else if (error.name === 'SecurityError') {
                return { success: false, message: '请使用HTTPS或localhost访问' };
            } else if (error.name === 'UserCancelledError') {
                return { success: false, message: '用户取消了设备选择' };
            }

            return { success: false, message: `连接失败: ${error.message || error}` };
        }
    }

    /**
     * 微信小程序蓝牙扫描连接
     */
    private wxScanAndConnect(): Promise<{ success: boolean; message: string; device?: BluetoothDeviceInfo }> {
        return new Promise((resolve) => {
            // 初始化蓝牙适配器
            wx.openBluetoothAdapter({
                success: () => {
                    console.log('[微信蓝牙] 适配器初始化成功');
                    this.setState(BluetoothState.SCANNING);

                    // 监听设备发现
                    wx.onBluetoothDeviceFound((res) => {
                        const devices = res.devices || [];
                        devices.forEach((d: any) => {
                            if (d.name && d.name.startsWith(BLUETOOTH_CONFIG.DEVICE_NAME_PREFIX)) {
                                console.log('[微信蓝牙] 发现设备:', d.name, d.deviceId);
                                this.wxDevices.push({
                                    id: d.deviceId,
                                    name: d.name,
                                    rssi: d.RSSI
                                });
                            }
                        });
                    });

                    // 监听连接状态
                    wx.onBLEConnectionStateChange((res) => {
                        console.log('[微信蓝牙] 连接状态:', res.connected);
                        if (!res.connected) {
                            this.handleDisconnect();
                        }
                    });

                    // 监听数据接收
                    wx.onBLECharacteristicValueChange((res) => {
                        const value = res.value;
                        const buffer = new ArrayBuffer(value.byteLength);
                        const dataView = new DataView(buffer);
                        for (let i = 0; i < value.byteLength; i++) {
                            dataView.setUint8(i, dataView.getUint8(i));
                        }
                        const decoder = new TextDecoder('utf-8');
                        const chunk = decoder.decode(buffer);
                        this.handleWxNotification(chunk);
                    });

                    // 开始搜索设备
                    wx.startBluetoothDevicesDiscovery({
                        services: [BLUETOOTH_CONFIG.SERVICE_UUID],
                        allowDuplicatesKey: false,
                        success: () => {
                            console.log('[微信蓝牙] 开始搜索设备...');
                            // 模拟环境自动返回发现的设备
                            setTimeout(() => {
                                if (this.wxDevices.length > 0) {
                                    // 自动连接第一个设备
                                    this.wxConnectDevice(this.wxDevices[0].id, resolve);
                                } else {
                                    resolve({
                                        success: false,
                                        message: '未发现附近的游戏设备'
                                    });
                                }
                            }, 3000);
                        },
                        fail: (err: any) => {
                            console.error('[微信蓝牙] 搜索失败:', err);
                            this.setState(BluetoothState.ERROR);
                            resolve({ success: false, message: '搜索设备失败' });
                        }
                    });
                },
                fail: (err: any) => {
                    console.error('[微信蓝牙] 初始化失败:', err);
                    this.setState(BluetoothState.UNAVAILABLE);
                    resolve({ success: false, message: '蓝牙初始化失败，请确保蓝牙已开启' });
                }
            });
        });
    }

    /**
     * 微信小程序连接设备
     */
    private wxConnectDevice(deviceId: string, resolve: (result: any) => void): void {
        this.setState(BluetoothState.CONNECTING);

        wx.createBLEConnection({
            deviceId,
            timeout: BLUETOOTH_CONFIG.CONNECTION_TIMEOUT,
            success: () => {
                console.log('[微信蓝牙] 连接成功');
                this.wxDeviceId = deviceId;
                this.setState(BluetoothState.CONNECTED);

                // 获取服务
                wx.getBLEDeviceServices({
                    deviceId,
                    success: (res: any) => {
                        const services = res.services || [];
                        const targetService = services.find((s: any) =>
                            s.uuid.toLowerCase().includes(BLUETOOTH_CONFIG.SERVICE_UUID.slice(4, 8))
                        );

                        if (targetService) {
                            this.wxServiceId = targetService.uuid;

                            // 获取特征值
                            wx.getBLEDeviceCharacteristics({
                                deviceId,
                                serviceId: targetService.uuid,
                                success: (charRes: any) => {
                                    const chars = charRes.characteristics || [];
                                    const targetChar = chars.find((c: any) =>
                                        c.uuid.toLowerCase().includes(BLUETOOTH_CONFIG.CHARACTERISTIC_UUID.slice(4, 8)) &&
                                        c.properties.notify
                                    );

                                    if (targetChar) {
                                        this.wxCharacteristicId = targetChar.uuid;

                                        // 启用通知
                                        wx.notifyBLECharacteristicValueChange({
                                            deviceId,
                                            serviceId: this.wxServiceId,
                                            characteristicId: this.wxCharacteristicId,
                                            state: true,
                                            success: () => {
                                                console.log('[微信蓝牙] 通知已启用');
                                            }
                                        });
                                    }
                                }
                            });
                        }
                    }
                });

                resolve({
                    success: true,
                    message: '蓝牙连接成功',
                    device: this.wxDevices.find(d => d.id === deviceId)
                });
            },
            fail: (err: any) => {
                console.error('[微信蓝牙] 连接失败:', err);
                this.setState(BluetoothState.ERROR);
                resolve({ success: false, message: '连接设备失败' });
            }
        });
    }

    /**
     * 获取微信发现的设备列表
     */
    getDiscoveredDevices(): BluetoothDeviceInfo[] {
        return this.wxDevices;
    }

    /**
     * 微信接收数据处理
     */
    private handleWxNotification(chunk: string): void {
        if (chunk.startsWith('E')) {
            this.receiveBuffer += chunk.slice(1);
            this.processReceivedMessage();
        } else if (chunk.startsWith('C')) {
            this.receiveBuffer += chunk.slice(1);
        } else {
            this.receiveBuffer = chunk;
            this.processReceivedMessage();
        }
    }

    /**
     * 广播自身（等待其他设备连接）
     * 注意：Web Bluetooth API 不支持真正的广播
     * 微信小程序可以监听设备发现
     */
    async startAdvertising(): Promise<{ success: boolean; message: string }> {
        if (!this.isAvailable()) {
            return { success: false, message: '此设备不支持蓝牙功能' };
        }

        const displayName = BLUETOOTH_CONFIG.DEVICE_NAME_PREFIX + this.deviceName;

        // 微信小程序环境
        if (this.isWeChat()) {
            return new Promise((resolve) => {
                wx.openBluetoothAdapter({
                    success: () => {
                        console.log('[微信蓝牙] 适配器初始化成功');
                        this.setState(BluetoothState.WAITING);

                        // 监听连接状态
                        wx.onBLEConnectionStateChange((res) => {
                            if (res.connected) {
                                this.wxDeviceId = res.deviceId;
                                this.setState(BluetoothState.CONNECTED);
                            }
                        });

                        resolve({
                            success: true,
                            message: `等待连接中...\n设备名: ${displayName}`
                        });
                    },
                    fail: (err: any) => {
                        resolve({ success: false, message: '蓝牙初始化失败' });
                    }
                });
            });
        }

        // Web Bluetooth 不支持真正的广播
        console.log('[蓝牙] 等待其他设备连接...');
        console.log('[蓝牙] 设备标识:', displayName);

        return {
            success: true,
            message: `等待连接中...\n设备名: ${displayName}\n请让对方扫描并选择此设备`
        };
    }

    /**
     * 发送消息
     */
    async send(type: string, data: any): Promise<boolean> {
        if (this.state !== BluetoothState.CONNECTED) {
            console.warn('[蓝牙] 未连接，无法发送');
            return false;
        }

        // 微信小程序环境
        if (this.isWeChat()) {
            return this.wxSend(type, data);
        }

        // Web Bluetooth 环境
        if (!this.characteristic) {
            console.warn('[蓝牙] 特征值未初始化');
            return false;
        }

        try {
            const msg: BluetoothMessage = {
                type,
                data,
                timestamp: Date.now()
            };

            const json = JSON.stringify(msg);
            const chunks = this.splitMessage(json);

            for (const chunk of chunks) {
                const encoder = new TextEncoder();
                const value = encoder.encode(chunk);
                await this.characteristic.writeValue(value);
            }

            console.log(`[蓝牙] 发送消息: ${type}`);
            return true;

        } catch (error) {
            console.error('[蓝牙] 发送失败:', error);
            return false;
        }
    }

    /**
     * 微信小程序发送消息
     */
    private wxSend(type: string, data: any): Promise<boolean> {
        return new Promise((resolve) => {
            if (!this.wxDeviceId || !this.wxServiceId || !this.wxCharacteristicId) {
                console.warn('[微信蓝牙] 连接信息不完整');
                resolve(false);
                return;
            }

            try {
                const msg: BluetoothMessage = {
                    type,
                    data,
                    timestamp: Date.now()
                };

                const json = JSON.stringify(msg);
                const chunks = this.splitMessage(json);

                // 逐块发送
                let sendIndex = 0;
                const sendNext = () => {
                    if (sendIndex >= chunks.length) {
                        console.log(`[微信蓝牙] 发送消息: ${type}`);
                        resolve(true);
                        return;
                    }

                    const chunk = chunks[sendIndex];
                    const buffer = new ArrayBuffer(chunk.length);
                    const dataView = new DataView(buffer);
                    for (let i = 0; i < chunk.length; i++) {
                        dataView.setUint8(i, chunk.charCodeAt(i));
                    }

                    wx.writeBLECharacteristicValue({
                        deviceId: this.wxDeviceId,
                        serviceId: this.wxServiceId,
                        characteristicId: this.wxCharacteristicId,
                        value: buffer,
                        success: () => {
                            sendIndex++;
                            sendNext();
                        },
                        fail: (err: any) => {
                            console.error('[微信蓝牙] 发送失败:', err);
                            resolve(false);
                        }
                    });
                };

                sendNext();

            } catch (error) {
                console.error('[微信蓝牙] 发送异常:', error);
                resolve(false);
            }
        });
    }

    /**
     * 分割消息（适应MTU限制）
     */
    private splitMessage(message: string): string[] {
        const chunks: string[] = [];
        const maxLen = BLUETOOTH_CONFIG.MAX_MTU - 2; // 预留长度标识

        for (let i = 0; i < message.length; i += maxLen) {
            chunks.push(message.slice(i, i + maxLen));
        }

        // 添加结束标记
        return chunks.map((chunk, index) => {
            const isLast = index === chunks.length - 1;
            return (isLast ? 'E' : 'C') + chunk;
        });
    }

    /**
     * 处理接收到的通知
     */
    private handleNotification(event: Event): void {
        const characteristic = event.target as BluetoothRemoteGATTCharacteristic;
        const value = characteristic.value;

        if (!value) return;

        const decoder = new TextDecoder('utf-8');
        const chunk = decoder.decode(value);

        // 检查是否是最后一个块
        if (chunk.startsWith('E')) {
            // 最后一块
            this.receiveBuffer += chunk.slice(1);
            this.processReceivedMessage();
        } else if (chunk.startsWith('C')) {
            // 继续块
            this.receiveBuffer += chunk.slice(1);
        } else {
            // 普通消息（无分块）
            this.receiveBuffer = chunk;
            this.processReceivedMessage();
        }
    }

    /**
     * 处理接收到的完整消息
     */
    private processReceivedMessage(): void {
        if (!this.receiveBuffer) return;

        try {
            const msg: BluetoothMessage = JSON.parse(this.receiveBuffer);
            console.log(`[蓝牙] 收到消息: ${msg.type}`);

            // 调用处理器
            const handlers = this.messageHandlers.get(msg.type);
            if (handlers) {
                handlers.forEach(h => h(msg));
            }

            // 通用处理器
            const allHandlers = this.messageHandlers.get('*');
            if (allHandlers) {
                allHandlers.forEach(h => h(msg));
            }

        } catch (error) {
            console.error('[蓝牙] 解析消息失败:', error);
        }

        this.receiveBuffer = '';
    }

    /**
     * 处理断开连接
     */
    private handleDisconnect(): void {
        console.log('[蓝牙] 连接已断开');
        this.setState(BluetoothState.DISCONNECTED);
        this.device = null;
        this.server = null;
        this.characteristic = null;
        this.wxDeviceId = '';
        this.wxServiceId = '';
        this.wxCharacteristicId = '';
    }

    /**
     * 断开连接
     */
    async disconnect(): Promise<void> {
        // 微信小程序环境
        if (this.isWeChat() && this.wxDeviceId) {
            wx.closeBLEConnection({
                deviceId: this.wxDeviceId,
                success: () => {
                    console.log('[微信蓝牙] 已断开连接');
                }
            });
            wx.closeBluetoothAdapter({
                success: () => {
                    console.log('[微信蓝牙] 适配器已关闭');
                }
            });
            this.handleDisconnect();
            return;
        }

        // Web Bluetooth 环境
        if (this.server?.connected) {
            this.server.disconnect();
            console.log('[蓝牙] 已断开连接');
        }

        this.handleDisconnect();
        this.setState(BluetoothState.IDLE);
    }

    /**
     * 注册消息处理器
     */
    on(type: string, handler: MessageHandler): void {
        if (!this.messageHandlers.has(type)) {
            this.messageHandlers.set(type, []);
        }
        this.messageHandlers.get(type)!.push(handler);
    }

    /**
     * 移除消息处理器
     */
    off(type: string, handler: MessageHandler): void {
        const handlers = this.messageHandlers.get(type);
        if (handlers) {
            const index = handlers.indexOf(handler);
            if (index > -1) {
                handlers.splice(index, 1);
            }
        }
    }

    /**
     * 设置状态
     */
    private setState(state: BluetoothState): void {
        this.state = state;
        if (this.stateHandler) {
            this.stateHandler(state);
        }
    }

    /**
     * 获取连接信息
     */
    getConnectionInfo(): {
        isConnected: boolean;
        deviceName: string;
        deviceId: string;
        environment: 'web' | 'wechat' | 'none';
    } {
        // 微信环境
        if (this.isWeChat()) {
            const device = this.wxDevices.find(d => d.id === this.wxDeviceId);
            return {
                isConnected: this.state === BluetoothState.CONNECTED,
                deviceName: device?.name || '',
                deviceId: this.wxDeviceId,
                environment: 'wechat'
            };
        }

        // Web 环境
        return {
            isConnected: this.state === BluetoothState.CONNECTED,
            deviceName: this.device?.name || '',
            deviceId: this.device?.id || '',
            environment: 'web'
        };
    }
}

export const BluetoothManager = new BluetoothManagerClass();
