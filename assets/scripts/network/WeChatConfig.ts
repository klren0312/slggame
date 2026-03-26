/**
 * 微信小程序 mDNS 配置
 */

// mDNS 服务配置
export const MDNS_CONFIG = {
    // 服务类型
    SERVICE_TYPE: '_slggame._tcp',

    // 服务端口
    SERVICE_PORT: 9527,

    // 服务名称前缀
    SERVICE_NAME_PREFIX: 'SLGGame_',

    // 发现超时（毫秒）
    DISCOVERY_TIMEOUT: 30000,

    // 扫描间隔（毫秒）
    SCAN_INTERVAL: 1000,
};

// 设备信息
export interface WeChatDeviceInfo {
    name: string;
    ip: string;
    port: number;
    serviceType?: string;
}

// 连接状态
export enum WeChatConnectionState {
    IDLE = 'idle',
    DISCOVERING = 'discovering',  // 正在发现服务
    ADVERTISING = 'advertising',  // 正在广播服务
    CONNECTING = 'connecting',
    CONNECTED = 'connected',
    DISCONNECTED = 'disconnected',
    ERROR = 'error',
}

// 消息类型
export enum WeChatMessageType {
    // 连接
    JOIN = 'join',
    LEAVE = 'leave',
    READY = 'ready',

    // 游戏同步
    SYNC_RESOURCES = 'sync_resources',
    SYNC_BUILDINGS = 'sync_buildings',
    SYNC_SOLDIERS = 'sync_soldiers',

    // 战斗
    ATTACK = 'attack',
    BATTLE_RESULT = 'battle_result',

    // 聊天
    CHAT = 'chat',

    // 心跳
    PING = 'ping',
    PONG = 'pong',
}

// 消息结构
export interface WeChatMessage {
    type: WeChatMessageType;
    data: any;
    senderId?: string;
    senderName?: string;
    timestamp: number;
}
