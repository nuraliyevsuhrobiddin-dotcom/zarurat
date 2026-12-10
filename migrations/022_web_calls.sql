-- Apply after 021. Voice calls from the website ("Internet orqali gaplashish").
-- A signed-in client rings the centre from the website; a coordinator or director who switched
-- call reception on in the cabinet answers in the browser. Only the browsers' connection details
-- (the WebRTC offer and answer) pass through here and are cleared when the call ends. The voice
-- itself goes directly between the two browsers, or through the TURN relay, and is never recorded.
-- When nobody is taking calls, or nobody answers, the attempt stays so a coordinator phones back.
-- Safe to run again.
BEGIN;
CREATE TABLE IF NOT EXISTS public.web_calls (
 id BIGSERIAL PRIMARY KEY,
 caller_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 status TEXT NOT NULL DEFAULT 'ringing',
 offer TEXT,
 answer TEXT,
 answered_by BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 answered_at TIMESTAMPTZ,
 ended_at TIMESTAMPTZ,
 CONSTRAINT web_calls_status CHECK(status IN ('ringing','connecting','answered','ended','missed','declined','cancelled','offline')),
 CONSTRAINT web_calls_sdp CHECK((offer IS NULL OR length(offer) BETWEEN 20 AND 30000) AND (answer IS NULL OR length(answer) BETWEEN 20 AND 30000))
);
CREATE INDEX IF NOT EXISTS idx_web_calls_open ON public.web_calls(status,created_at);
CREATE INDEX IF NOT EXISTS idx_web_calls_caller ON public.web_calls(caller_id,created_at DESC);
-- Staff whose cabinet is taking calls; refreshed every few seconds while reception is on.
CREATE TABLE IF NOT EXISTS public.web_call_presence (
 user_id BIGINT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
 seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
DO $$ DECLARE t TEXT; BEGIN
 FOREACH t IN ARRAY ARRAY['web_calls','web_call_presence'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
 END LOOP;
END $$;
GRANT USAGE,SELECT ON SEQUENCE public.web_calls_id_seq TO service_role;

-- Someone can take a call: a coordinator or director checked in within the last 30 seconds and
-- is not already talking. (A call left open by two crashed browsers stops counting after 90 minutes.)
CREATE OR REPLACE FUNCTION public.zar_web_call_available() RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM web_call_presence p JOIN users u ON u.id=p.user_id
  WHERE p.seen_at>now()-interval '30 seconds' AND u.role IN ('operator','director') AND u.blocked_at IS NULL
   AND NOT EXISTS(SELECT 1 FROM web_calls c WHERE c.answered_by=p.user_id AND c.status IN ('connecting','answered')
    AND c.answered_at>now()-interval '90 minutes'))
$$;

-- Calls nobody answered within a minute, or that never connected after a coordinator picked them
-- up, become missed. Returns the calls that just became missed, so coordinators can be told to
-- phone back exactly once. Calls left open for hours (a closed tab) are closed as well.
CREATE OR REPLACE FUNCTION public.zar_web_call_expire() RETURNS JSONB LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE r JSONB; BEGIN
 WITH gone AS (
  UPDATE web_calls SET status='missed',ended_at=now(),offer=NULL,answer=NULL
  WHERE (status='ringing' AND created_at<now()-interval '60 seconds')
     OR (status='connecting' AND answered_at<now()-interval '40 seconds')
  RETURNING id,caller_id
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',g.id,'name',u.name)),'[]'::jsonb) INTO r FROM gone g JOIN users u ON u.id=g.caller_id;
 UPDATE web_calls SET status='ended',ended_at=now(),offer=NULL,answer=NULL WHERE status='answered' AND answered_at<now()-interval '4 hours';
 RETURN r;
END $$;

-- A client starts a call. A new attempt replaces the caller's unfinished one. When nobody is
-- taking calls (or the client only asks to be phoned back) the attempt is kept as 'offline';
-- 'alert' says whether coordinators should get a Telegram note (once per caller in ten minutes).
CREATE OR REPLACE FUNCTION public.zar_web_call_start(p_user BIGINT,p_offer TEXT DEFAULT NULL) RETURNS JSONB LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE new_id BIGINT; recent BOOLEAN; BEGIN
 UPDATE web_calls SET status='cancelled',ended_at=now(),offer=NULL,answer=NULL WHERE caller_id=p_user AND status IN ('ringing','connecting');
 IF p_offer IS NULL OR NOT zar_web_call_available() THEN
  SELECT EXISTS(SELECT 1 FROM web_calls WHERE caller_id=p_user AND status IN ('offline','missed') AND created_at>now()-interval '10 minutes') INTO recent;
  INSERT INTO web_calls(caller_id,status,ended_at) VALUES(p_user,'offline',now()) RETURNING id INTO new_id;
  RETURN jsonb_build_object('state','offline','id',new_id,'alert',NOT recent);
 END IF;
 INSERT INTO web_calls(caller_id,offer) VALUES(p_user,p_offer) RETURNING id INTO new_id;
 RETURN jsonb_build_object('state','ringing','id',new_id);
END $$;

-- What the caller's browser waits for: the coordinator's answer, or the end of the call.
CREATE OR REPLACE FUNCTION public.zar_web_call_view(p_id BIGINT,p_user BIGINT) RETURNS JSONB LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE missed JSONB; c web_calls; who TEXT; BEGIN
 missed:=zar_web_call_expire();
 SELECT * INTO c FROM web_calls WHERE id=p_id AND caller_id=p_user;
 IF c.id IS NULL THEN RETURN jsonb_build_object('state','missing','missed',missed); END IF;
 SELECT name INTO who FROM users WHERE id=c.answered_by;
 RETURN jsonb_build_object('state',c.status,'answer',CASE WHEN c.status='answered' THEN c.answer END,
  'coordinator',CASE WHEN c.status IN ('connecting','answered') THEN who END,'missed',missed);
END $$;

-- A coordinator's cabinet checks in: marks them as taking calls and lists calls still ringing.
CREATE OR REPLACE FUNCTION public.zar_web_call_incoming(p_user BIGINT) RETURNS JSONB LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE missed JSONB; calls JSONB; BEGIN
 INSERT INTO web_call_presence(user_id,seen_at) VALUES(p_user,now()) ON CONFLICT(user_id) DO UPDATE SET seen_at=now();
 missed:=zar_web_call_expire();
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'callerName',u.name,'callerPhone',u.phone,'createdAt',c.created_at) ORDER BY c.created_at),'[]'::jsonb)
  INTO calls FROM web_calls c JOIN users u ON u.id=c.caller_id WHERE c.status='ringing';
 RETURN jsonb_build_object('calls',calls,'missed',missed);
END $$;

CREATE OR REPLACE FUNCTION public.zar_web_call_presence_off(p_user BIGINT) RETURNS BOOLEAN LANGUAGE sql SET search_path=public,pg_temp AS $$
 DELETE FROM web_call_presence WHERE user_id=p_user;
 SELECT true;
$$;

-- Only one coordinator gets the call: the first to pick it up while it still rings.
CREATE OR REPLACE FUNCTION public.zar_web_call_claim(p_id BIGINT,p_user BIGINT) RETURNS JSONB LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE c web_calls; u users; BEGIN
 UPDATE web_calls SET status='connecting',answered_by=p_user,answered_at=now()
  WHERE id=p_id AND status='ringing' AND created_at>now()-interval '60 seconds' RETURNING * INTO c;
 IF c.id IS NULL THEN RETURN jsonb_build_object('state','taken'); END IF;
 SELECT * INTO u FROM users WHERE id=c.caller_id;
 RETURN jsonb_build_object('state','claimed','offer',c.offer,'callerId',u.id,'callerName',u.name,'callerPhone',u.phone);
END $$;

CREATE OR REPLACE FUNCTION public.zar_web_call_answer(p_id BIGINT,p_user BIGINT,p_answer TEXT) RETURNS JSONB LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE n INTEGER; BEGIN
 UPDATE web_calls SET status='answered',answer=p_answer,offer=NULL,answered_at=now() WHERE id=p_id AND status='connecting' AND answered_by=p_user;
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN jsonb_build_object('state',CASE WHEN n=1 THEN 'answered' ELSE 'gone' END);
END $$;

-- Either side hangs up. Before the voice connects: the caller cancels, a coordinator declines, and
-- a pick-up that never connected counts as missed. p_failed marks a call whose connection failed,
-- which also counts as missed so a coordinator phones back.
CREATE OR REPLACE FUNCTION public.zar_web_call_end(p_id BIGINT,p_user BIGINT,p_staff BOOLEAN,p_failed BOOLEAN DEFAULT false) RETURNS JSONB LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE c web_calls; next_status TEXT; BEGIN
 SELECT * INTO c FROM web_calls WHERE id=p_id FOR UPDATE;
 IF c.id IS NULL OR (NOT p_staff AND c.caller_id<>p_user) THEN RETURN jsonb_build_object('state','missing'); END IF;
 IF c.status='ringing' THEN next_status:=CASE WHEN p_staff THEN 'declined' ELSE 'cancelled' END;
 ELSIF c.status='connecting' AND NOT p_staff THEN next_status:='cancelled';
 ELSIF c.status='connecting' AND c.answered_by=p_user THEN next_status:='missed';
 ELSIF c.status='answered' AND (NOT p_staff OR c.answered_by=p_user) THEN next_status:=CASE WHEN p_failed THEN 'missed' ELSE 'ended' END;
 END IF;
 IF next_status IS NOT NULL THEN
  UPDATE web_calls SET status=next_status,ended_at=now(),offer=NULL,answer=NULL,
   answered_by=CASE WHEN next_status='declined' THEN p_user ELSE answered_by END WHERE id=p_id;
  RETURN jsonb_build_object('state',next_status);
 END IF;
 RETURN jsonb_build_object('state',c.status);
END $$;

-- The cabinet's call log: who called, when, and what happened.
CREATE OR REPLACE FUNCTION public.zar_web_call_recent(p_limit INTEGER) RETURNS JSONB LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE r JSONB; BEGIN
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'status',c.status,'createdAt',c.created_at,'answeredAt',c.answered_at,'endedAt',c.ended_at,
  'callerId',u.id,'callerName',u.name,'callerPhone',u.phone,'answeredBy',a.name) ORDER BY c.id DESC),'[]'::jsonb) INTO r
 FROM (SELECT * FROM web_calls ORDER BY id DESC LIMIT greatest(1,least(coalesce(p_limit,30),100))) c
 JOIN users u ON u.id=c.caller_id LEFT JOIN users a ON a.id=c.answered_by;
 RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.zar_web_calls_ready() RETURNS BOOLEAN LANGUAGE sql SET search_path=public,pg_temp AS $$ SELECT true $$;

REVOKE ALL ON FUNCTION public.zar_web_call_available(),public.zar_web_call_expire(),public.zar_web_call_start(BIGINT,TEXT),
 public.zar_web_call_view(BIGINT,BIGINT),public.zar_web_call_incoming(BIGINT),public.zar_web_call_presence_off(BIGINT),
 public.zar_web_call_claim(BIGINT,BIGINT),public.zar_web_call_answer(BIGINT,BIGINT,TEXT),public.zar_web_call_end(BIGINT,BIGINT,BOOLEAN,BOOLEAN),
 public.zar_web_call_recent(INTEGER),public.zar_web_calls_ready() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.zar_web_call_available(),public.zar_web_call_expire(),public.zar_web_call_start(BIGINT,TEXT),
 public.zar_web_call_view(BIGINT,BIGINT),public.zar_web_call_incoming(BIGINT),public.zar_web_call_presence_off(BIGINT),
 public.zar_web_call_claim(BIGINT,BIGINT),public.zar_web_call_answer(BIGINT,BIGINT,TEXT),public.zar_web_call_end(BIGINT,BIGINT,BOOLEAN,BOOLEAN),
 public.zar_web_call_recent(INTEGER),public.zar_web_calls_ready() TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
