import config from '@colyseus/tools';
import { defineRoom } from '@colyseus/core';
import { MatchRoom } from './match-room.js';

export default config({
  rooms: {
    match: defineRoom(MatchRoom),
  },
});
