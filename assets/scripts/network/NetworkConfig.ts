/**
 * 网络配置
 */

// 消息类型
export enum MessageType {
    // 连接相关
    JOIN_ROOM = 'join_room',
    LEAVE_ROOM = 'leave_room',
    PLAYER_READY = 'player_ready',

    // 游戏同步
    GAME_START = 'game_start',
    SYNC_RESOURCES = 'sync_resources',
    SYNC_BUILDING = 'sync_building',
    SYNC_SOLDIER = 'sync_soldier',

    // 战斗相关
    ATTACK_PLAYER = 'attack_player',
    BATTLE_RESULT = 'battle_result',

    // 聊天
    CHAT = 'chat',

    // 心跳
    HEARTBEAT = 'heartbeat',
}

// 玩家信息
export interface PlayerInfo {
    id: string;
    name: string;
    resources: { [key: string]: number };
    buildings: any[];
    soldiers: any[];
    isReady: boolean;
}

// 房间信息
export interface RoomInfo {
    id: string;
    hostId: string;
    players: PlayerInfo[];
    isPlaying: boolean;
}

// 网络消息
export interface NetworkMessage {
    type: MessageType;
    data: any;
    senderId?: string;
    timestamp: number;
}
