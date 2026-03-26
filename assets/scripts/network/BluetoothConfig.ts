/**
 * 蓝牙配置
 */

// 蓝牙服务UUID（用于识别游戏）
export const BLUETOOTH_CONFIG = {
    // 服务UUID（自定义，用于游戏通信）
    SERVICE_UUID: '0000ffe0-0000-1000-8000-00805f9b34fb',
    // 特征UUID（用于数据传输）
    CHARACTERISTIC_UUID: '0000ffe1-0000-1000-8000-00805f9b34fb',

    // 设备名称前缀
    DEVICE_NAME_PREFIX: 'SLG_GAME_',

    // 最大传输单元
    MAX_MTU: 20,

    // 连接超时（毫秒）
    CONNECTION_TIMEOUT: 10000,
};

// 蓝牙状态
export enum BluetoothState {
    UNAVAILABLE = 'unavailable',   // 蓝牙不可用
    IDLE = 'idle',                 // 空闲
    SCANNING = 'scanning',         // 扫描中
    WAITING = 'waiting',           // 等待连接（作为主机）
    CONNECTING = 'connecting',     // 连接中
    CONNECTED = 'connected',       // 已连接
    DISCONNECTED = 'disconnected', // 已断开
    ERROR = 'error',               // 错误
}

// 蓝牙设备信息
export interface BluetoothDeviceInfo {
    id: string;
    name: string;
    rssi?: number;
}

// 蓝牙消息
export interface BluetoothMessage {
    type: string;
    data: any;
    timestamp: number;
}
