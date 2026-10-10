import 'package:ditonton/data/models/episode_model.dart';
import 'package:ditonton/data/models/season_model.dart';
import 'package:ditonton/domain/entities/episode.dart';
import 'package:ditonton/domain/entities/season.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const tEpisodeModel = EpisodeModel(
    id: 1001,
    name: 'Episode 1',
    overview: 'Episode overview',
    stillPath: '/still.jpg',
    airDate: '2020-05-05',
    episodeNumber: 1,
    seasonNumber: 1,
    voteAverage: 7.5,
    voteCount: 10,
    productionCode: 'S01E01',
    runtime: 60,
    showId: 1,
  );

  const tEpisodeEntity = Episode(
    id: 1001,
    name: 'Episode 1',
    overview: 'Episode overview',
    stillPath: '/still.jpg',
    airDate: '2020-05-05',
    episodeNumber: 1,
    seasonNumber: 1,
    voteAverage: 7.5,
    voteCount: 10,
    productionCode: 'S01E01',
    runtime: 60,
    showId: 1,
  );

  const tSeasonModel = SeasonModel(
    id: 100,
    name: 'Season 1',
    overview: 'Season overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodeCount: 10,
    episodes: <EpisodeModel>[tEpisodeModel],
  );

  const tSeasonEntity = Season(
    id: 100,
    name: 'Season 1',
    overview: 'Season overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodeCount: 10,
    episodes: <Episode>[tEpisodeEntity],
  );

  group('SeasonModel', () {
    test('should be a subclass of Season entity', () {
      final result = tSeasonModel.toEntity();
      expect(result, tSeasonEntity);
    });

    test('should support value equality (Equatable)', () {
      const same = SeasonModel(
        id: 100,
        name: 'Season 1',
        overview: 'Season overview',
        posterPath: '/season.jpg',
        seasonNumber: 1,
        airDate: '2020-05-05',
        episodeCount: 10,
        episodes: <EpisodeModel>[tEpisodeModel],
      );

      expect(same, tSeasonModel);
      expect(same.hashCode, tSeasonModel.hashCode);
      // akses props biar getter props ke-cover
      expect(same.props, tSeasonModel.props);
    });

    group('fromJson', () {
      test('should return a valid model from JSON map', () {
        final jsonMap = <String, dynamic>{
          'id': 100,
          'name': 'Season 1',
          'overview': 'Season overview',
          'poster_path': '/season.jpg',
          'season_number': 1,
          'air_date': '2020-05-05',
          'episode_count': 10,
          'episodes': [
            {
              'id': 1001,
              'name': 'Episode 1',
              'overview': 'Episode overview',
              'still_path': '/still.jpg',
              'air_date': '2020-05-05',
              'episode_number': 1,
              'season_number': 1,
              'vote_average': 7.5,
              'vote_count': 10,
              'production_code': 'S01E01',
              'runtime': 60,
              'show_id': 1,
            }
          ],
        };

        final result = SeasonModel.fromJson(jsonMap);
        expect(result, tSeasonModel);
      });

      test('should fill defaults when keys are missing', () {
        final jsonMap = <String, dynamic>{};

        final result = SeasonModel.fromJson(jsonMap);

        expect(result.id, 0);
        expect(result.name, '');
        expect(result.overview, '');
        expect(result.posterPath, null);
        expect(result.seasonNumber, 0);
        expect(result.airDate, null);
        expect(result.episodeCount, 0);
        expect(result.episodes, <EpisodeModel>[]);
      });

      test('should set episodes to empty list when episodes is null', () {
        final jsonMap = <String, dynamic>{
          'id': 1,
          'name': 'S',
          'overview': 'O',
          'poster_path': null,
          'season_number': 1,
          'air_date': null,
          'episode_count': 0,
          'episodes': null,
        };

        final result = SeasonModel.fromJson(jsonMap);

        expect(result.episodes, <EpisodeModel>[]);
      });
    });

    group('toJson', () {
      test('should return a JSON map containing proper data', () {
        final result = tSeasonModel.toJson();

        final expected = <String, dynamic>{
          'id': 100,
          'name': 'Season 1',
          'overview': 'Season overview',
          'poster_path': '/season.jpg',
          'season_number': 1,
          'air_date': '2020-05-05',
          'episode_count': 10,
          'episodes': [
            {
              'id': 1001,
              'name': 'Episode 1',
              'overview': 'Episode overview',
              'still_path': '/still.jpg',
              'air_date': '2020-05-05',
              'episode_number': 1,
              'season_number': 1,
              'vote_average': 7.5,
              'vote_count': 10,
              'production_code': 'S01E01',
              'runtime': 60,
              'show_id': 1,
            }
          ],
        };

        expect(result, expected);
      });

      test('should include nulls when fields are null', () {
        const modelWithNulls = SeasonModel(
          id: 1,
          name: '',
          overview: '',
          posterPath: null,
          seasonNumber: 0,
          airDate: null,
          episodeCount: 0,
          episodes: <EpisodeModel>[],
        );

        final result = modelWithNulls.toJson();

        expect(result, <String, dynamic>{
          'id': 1,
          'name': '',
          'overview': '',
          'poster_path': null,
          'season_number': 0,
          'air_date': null,
          'episode_count': 0,
          'episodes': <dynamic>[],
        });
      });
    });
  });
}
