/**
 * 游戏配置 - 简化版
 */

// 资源类型
export enum ResourceType {
    GOLD = 'gold',
    WOOD = 'wood',
    STONE = 'stone',
    FOOD = 'food',
}

// 建筑类型
export enum BuildingType {
    BARRACKS = 'barracks',
    LUMBER_MILL = 'lumber_mill',
    QUARRY = 'quarry',
    FARM = 'farm',
    TOWN_HALL = 'town_hall',
}

// 士兵类型
export enum SoldierType {
    INFANTRY = 'infantry',
    ARCHER = 'archer',
    CAVALRY = 'cavalry',
}

// 配置数据
export const BUILDING_DATA = {
    [BuildingType.BARRACKS]: { name: '兵营', gold: 200, wood: 50, stone: 30, time: 10 },
    [BuildingType.LUMBER_MILL]: { name: '伐木场', gold: 100, wood: 0, stone: 10, time: 5 },
    [BuildingType.QUARRY]: { name: '采石场', gold: 100, wood: 20, stone: 0, time: 5 },
    [BuildingType.FARM]: { name: '农场', gold: 150, wood: 30, stone: 0, time: 8 },
    [BuildingType.TOWN_HALL]: { name: '城镇大厅', gold: 500, wood: 100, stone: 80, time: 15 },
};

export const SOLDIER_DATA = {
    [SoldierType.INFANTRY]: { name: '步兵', gold: 50, wood: 20, food: 10, time: 5 },
    [SoldierType.ARCHER]: { name: '弓箭手', gold: 60, wood: 30, food: 10, time: 8 },
    [SoldierType.CAVALRY]: { name: '骑兵', gold: 100, wood: 50, stone: 20, food: 20, time: 12 },
};

export const MARCH_TIME = 15;
