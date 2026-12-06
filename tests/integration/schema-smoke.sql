BEGIN;
DO $$
DECLARE sid uuid := '00000000-0000-4000-8000-000000000101';
DECLARE sid2 uuid := '00000000-0000-4000-8000-000000000103';
DECLARE mid uuid := '00000000-0000-4000-8000-000000000102';
DECLARE mid2 uuid := '00000000-0000-4000-8000-000000000104';
BEGIN
 INSERT INTO house_sessions(session_id,owner_id) VALUES(sid,'ci-owner'),(sid2,'ci-other-owner');
 INSERT INTO house_members(id,session_id,principal_id,role) VALUES(mid,sid,'ci-owner','owner'),(mid2,sid2,'ci-other-owner','owner');
 INSERT INTO session_credentials(session_id,member_id,credential_hash,credential_type,expires_at) VALUES(sid,mid,repeat('a',64),'controller',now()+interval '1 hour');
 INSERT INTO house_events(session_id,event_type,idempotency_key) VALUES(sid,'DOORBELL_PRESSED','ci-idempotency-key-0001');

 BEGIN
  INSERT INTO house_events(session_id,event_type,idempotency_key) VALUES(sid,'DOORBELL_PRESSED','ci-idempotency-key-0001');
  RAISE EXCEPTION 'duplicate event key accepted';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;

 BEGIN
  INSERT INTO session_credentials(session_id,member_id,credential_hash,credential_type,expires_at) VALUES(sid,mid2,repeat('b',64),'display',now()+interval '1 hour');
  RAISE EXCEPTION 'cross-session credential member accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;

 BEGIN
  INSERT INTO session_credentials(session_id,member_id,credential_hash,credential_type,expires_at) VALUES(sid,mid,repeat('g',64),'controller',now()+interval '1 hour');
  RAISE EXCEPTION 'non-hex credential hash accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;

 BEGIN
  INSERT INTO house_sessions(owner_id,living_room_brightness_milli) VALUES('invalid-brightness',2600);
  RAISE EXCEPTION 'invalid brightness accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;

 BEGIN
  INSERT INTO house_sessions(owner_id,ac_temp_celsius) VALUES('invalid-ac',31);
  RAISE EXCEPTION 'invalid AC accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;

 BEGIN
  INSERT INTO house_sessions(owner_id,front_door_locked,front_door_open) VALUES('invalid-door-state',true,true);
  RAISE EXCEPTION 'locked and open front door state accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;
ROLLBACK;
