/// <reference path="../pb_data/types.d.ts" />

/** Avís diari: els minuts (0 o 30) de l'hora triada, per poder avisar cada mitja hora. */
migrate(
  (app) => {
    const subs = app.findCollectionByNameOrId('push_subscriptions');
    subs.fields.add(new NumberField({ name: 'minute', onlyInt: true, min: 0, max: 59 }));
    app.save(subs);
    app.db().newQuery('UPDATE push_subscriptions SET minute = 0 WHERE minute IS NULL').execute();
  },
  (app) => {
    const subs = app.findCollectionByNameOrId('push_subscriptions');
    subs.fields.removeByName('minute');
    app.save(subs);
  },
);
