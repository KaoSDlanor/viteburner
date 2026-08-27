export type BaseEvent = {
	id: string;
};

export type SetConfigEvent = {
	type: 'SetConfig';
	newConfig: Config;
} & BaseEvent;

export type GetConfigEvent = {
	type: 'GetConfig';
} & BaseEvent;
