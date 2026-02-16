const store = require('../data/store');

function getAllPresenters() {
  return store.presenters.map(function(p) {
    return {
      id: p.id,
      name: p.name,
      email: p.email,
      available_from: p.available_from,
      available_until: p.available_until,
      timezone: p.timezone
    };
  });
}

function getPresenterById(id) {
  const presenter = store.presenters.find(function(p) {
    return p.id === id;
  });
  if (!presenter) {
    return null;
  }
  return {
    id: presenter.id,
    name: presenter.name,
    email: presenter.email,
    available_from: presenter.available_from,
    available_until: presenter.available_until,
    timezone: presenter.timezone
  };
}

function createPresenter(data) {
  const newPresenter = {
    id: store.counters.presenterId++,
    name: data.name,
    email: data.email,
    available_from: data.available_from,
    available_until: data.available_until,
    timezone: data.timezone
  };
  store.presenters.push(newPresenter);
  return {
    id: newPresenter.id,
    name: newPresenter.name,
    email: newPresenter.email,
    available_from: newPresenter.available_from,
    available_until: newPresenter.available_until,
    timezone: newPresenter.timezone
  };
}

function findPresenterByEmail(email) {
  const presenter = store.presenters.find(function(p) {
    return p.email.toLowerCase() === email.toLowerCase();
  });
  if (!presenter) {
    return null;
  }
  return {
    id: presenter.id,
    name: presenter.name,
    email: presenter.email,
    available_from: presenter.available_from,
    available_until: presenter.available_until,
    timezone: presenter.timezone
  };
}

module.exports = {
  getAllPresenters,
  getPresenterById,
  createPresenter,
  findPresenterByEmail
};
