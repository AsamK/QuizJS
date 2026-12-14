import React from 'react';
import { useSelector } from 'react-redux';

import { selectedGameCategoriesForSelectionSelector } from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { selectCategoryForSelectedGame } from '../redux/thunks';
import './CategorySelection.css';
import { activateOnKey } from './utils';

function CategorySelection(): React.ReactElement {
    const categories = useSelector(selectedGameCategoriesForSelectionSelector);
    const dispatch = useThunkDispatch();

    return (
        <div className="qd-category-selection">
            {categories
                ? categories.map((category, i) => {
                      const select = () => dispatch(selectCategoryForSelectedGame(i));
                      return (
                          <div
                              className="qd-category-selection_item"
                              key={category.cat_id}
                              style={{ backgroundColor: category.color }}
                              role="button"
                              tabIndex={0}
                              onClick={select}
                              onKeyDown={activateOnKey(select)}
                          >
                              {category.name}
                          </div>
                      );
                  })
                : null}
        </div>
    );
}

export default CategorySelection;
